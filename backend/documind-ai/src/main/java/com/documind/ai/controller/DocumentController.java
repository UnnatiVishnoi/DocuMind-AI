package com.documind.ai.controller;

import com.documind.ai.dto.AskRequest;
import com.documind.ai.dto.AskResponse;
import com.documind.ai.dto.Citation;
import com.documind.ai.entity.Document;
import com.documind.ai.entity.User;
import com.documind.ai.service.AuthService;
import com.documind.ai.service.DocumentService;
import com.documind.ai.service.GeminiService;
import com.documind.ai.util.EmbeddingUtil;
import com.documind.ai.util.PdfUtil;
import com.documind.ai.util.TextChunker;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;

// Owner-scoped PDF upload, extraction, page-aware chunking, lexical retrieval,
// source citations and Q&A. Every document endpoint requires a valid bearer token.

@RestController
@RequestMapping("/api/docs")
@CrossOrigin(origins = "${documind.allowed-origins:http://localhost:5173,http://localhost:3000}")
public class DocumentController {

    private static final double MIN_SCORE = 0.01;
    private static final int MAX_CACHED_INDEXES = 50;

    private final DocumentService documentService;
    private final GeminiService geminiService;
    private final AuthService authService;
    private final Path uploadRoot;
    private final int chunkSize;
    private final int topChunks;

    // In-memory retrieval index keyed by document id; access is always preceded by an owner check.
    private final Map<Long, DocumentIndex> indexCache = new ConcurrentHashMap<>();

    public DocumentController(
            DocumentService documentService,
            GeminiService geminiService,
            AuthService authService,
            @Value("${documind.upload-dir:./uploads}") String uploadDir,
            @Value("${documind.chunk-size:500}") int chunkSize,
            @Value("${documind.top-chunks:3}") int topChunks) {
        this.documentService = documentService;
        this.geminiService = geminiService;
        this.authService = authService;
        this.uploadRoot = Path.of(uploadDir).toAbsolutePath().normalize();
        this.chunkSize = chunkSize > 0 ? chunkSize : 500;
        this.topChunks = topChunks > 0 ? topChunks : 3;
    }

    @PostMapping("/upload")
    public Document upload(@RequestParam("file") MultipartFile file, HttpServletRequest request) throws IOException {
        User owner = authService.authenticate(request.getHeader("Authorization"));
        if (file == null || file.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please select a PDF file");
        }

        String originalName = file.getOriginalFilename() == null ? "document.pdf" : file.getOriginalFilename();
        if (!originalName.toLowerCase(Locale.ROOT).endsWith(".pdf")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Only PDF files are supported");
        }

        byte[] bytes = file.getBytes();
        if (bytes.length < 4 || bytes[0] != '%' || bytes[1] != 'P' || bytes[2] != 'D' || bytes[3] != 'F') {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "File is not a valid PDF");
        }

        String safeName = Path.of(originalName).getFileName().toString()
                .replaceAll("[^A-Za-z0-9._-]", "_");
        String storedName = UUID.randomUUID() + "_" + safeName;

        Files.createDirectories(uploadRoot);
        Path savedPath = uploadRoot.resolve(storedName).normalize();
        if (!savedPath.startsWith(uploadRoot)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid upload path");
        }
        Files.write(savedPath, bytes);

        DocumentIndex extracted;
        try {
            extracted = buildIndex(null, safeName, savedPath);
        } catch (IOException e) {
            Files.deleteIfExists(savedPath);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Could not read PDF: " + e.getMessage());
        }

        if (extracted == null || extracted.chunks.isEmpty()) {
            Files.deleteIfExists(savedPath);
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "No extractable text found. Scanned/image-only PDFs are not supported.");
        }

        Document doc = new Document();
        doc.setOwner(owner);
        doc.setFileName(safeName);
        doc.setFilePath(savedPath.toString());
        doc.setChunkCount(extracted.chunks.size());
        doc.setTextLength(extracted.textLength);
        doc.setPageCount(extracted.pageCount);
        doc = documentService.saveDocument(doc);

        cacheIndex(doc.getId(), new DocumentIndex(doc.getId(), doc.getFileName(),
                extracted.chunks, extracted.embeddings, extracted.chunkPages,
                extracted.textLength, extracted.pageCount));
        return doc;
    }

    // JSON body: {"question": "...", "documentId": 1}
    @PostMapping(value = "/ask", consumes = MediaType.APPLICATION_JSON_VALUE)
    public AskResponse askJson(@RequestBody AskRequest request, HttpServletRequest httpRequest) {
        User owner = authService.authenticate(httpRequest.getHeader("Authorization"));
        if (request == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Question is required");
        }
        return answer(request.getQuestion(), request.getDocumentId(), owner);
    }

    // Backwards-compatible form/query param: POST /api/docs/ask?question=...
    @PostMapping(value = "/ask", params = "question")
    public AskResponse askParam(@RequestParam("question") String question,
                                @RequestParam(value = "documentId", required = false) Long documentId,
                                HttpServletRequest httpRequest) {
        User owner = authService.authenticate(httpRequest.getHeader("Authorization"));
        return answer(question, documentId, owner);
    }

    @GetMapping
    public List<Document> listDocuments(HttpServletRequest request) {
        return documentService.findAllForOwner(authService.authenticate(request.getHeader("Authorization")));
    }

    @GetMapping("/{id}")
    public Document getDocument(@PathVariable Long id, HttpServletRequest request) {
        return documentService.findForOwner(id, authService.authenticate(request.getHeader("Authorization")));
    }

    // Read-only owner-scoped PDF streaming for the in-app reader and download button.
    @GetMapping("/{id}/file")
    public ResponseEntity<byte[]> getFile(@PathVariable Long id,
                                          @RequestParam(value = "download", defaultValue = "false") boolean download,
                                          HttpServletRequest request) throws IOException {
        User owner = authService.authenticate(request.getHeader("Authorization"));
        Document doc = documentService.findForOwner(id, owner);
        Path file = Path.of(doc.getFilePath()).toAbsolutePath().normalize();
        if (!file.startsWith(uploadRoot) || !Files.isRegularFile(file)) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "PDF file not found");
        }
        ContentDisposition disposition = (download
                ? ContentDisposition.attachment()
                : ContentDisposition.inline())
                .filename(doc.getFileName(), StandardCharsets.UTF_8).build();
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition.toString())
                .cacheControl(org.springframework.http.CacheControl.noStore())
                .body(Files.readAllBytes(file));
    }

    @DeleteMapping("/{id}")
    public Map<String, Object> deleteDocument(@PathVariable Long id, HttpServletRequest request) {
        User owner = authService.authenticate(request.getHeader("Authorization"));
        Document doc = documentService.findForOwner(id, owner);
        documentService.deleteById(id);
        indexCache.remove(id);
        try {
            Path file = Path.of(doc.getFilePath()).toAbsolutePath().normalize();
            if (file.startsWith(uploadRoot)) Files.deleteIfExists(file);
        } catch (IOException ignored) {
            // database record is already removed; disk cleanup is best-effort
        }
        return Map.of("deleted", true, "id", id);
    }

    // Public health check: intentionally contains no user or document data.
    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of(
                "status", "ok",
                "service", "DocuMind AI",
                "geminiConfigured", geminiService.isConfigured()
        );
    }

    private AskResponse answer(String question, Long documentId, User owner) {
        if (question == null || question.isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Question is required");
        }

        Long targetId = documentId;
        if (targetId != null) {
            documentService.findForOwner(targetId, owner); // enforce ownership before retrieval
        } else {
            List<Document> owned = documentService.findAllForOwner(owner);
            if (owned.isEmpty()) {
                return new AskResponse("Please upload a PDF document first.", "none", null, null, List.of());
            }
            targetId = owned.get(0).getId();
        }

        DocumentIndex index = resolveIndex(targetId, owner);
        if (index == null || index.chunks.isEmpty()) {
            return new AskResponse("Please upload a PDF document first.", "none", null, null, List.of());
        }
        Long resolvedDocumentId = index.documentId;

        Map<String, Integer> queryVector = EmbeddingUtil.getWordFrequency(question);
        List<ScoredChunk> scored = new ArrayList<>();
        for (int i = 0; i < index.embeddings.size(); i++) {
            double score = EmbeddingUtil.cosineSimilarity(queryVector, index.embeddings.get(i));
            if (score > MIN_SCORE) {
                scored.add(new ScoredChunk(i, score, index.chunks.get(i)));
            }
        }
        scored.sort(Comparator.comparingDouble(ScoredChunk::score).reversed());
        List<ScoredChunk> top = scored.subList(0, Math.min(topChunks, scored.size()));

        if (top.isEmpty()) {
            return new AskResponse("No relevant information found in this document for that question.",
                    "none", resolvedDocumentId, index.fileName, List.of());
        }

        StringBuilder context = new StringBuilder();
        List<Citation> citations = new ArrayList<>();
        for (ScoredChunk hit : top) {
            context.append("[Chunk ").append(hit.chunkIndex + 1).append("] ")
                    .append(hit.text).append("\n\n");
            Integer page = hit.chunkIndex < index.chunkPages.size()
                    ? index.chunkPages.get(hit.chunkIndex) : null;
            citations.add(new Citation(resolvedDocumentId, index.fileName, hit.chunkIndex,
                    round(hit.score), excerpt(hit.text, 260), page));
        }

        String extractive = top.stream()
                .limit(2)
                .map(hit -> excerpt(hit.text, 400))
                .reduce((a, b) -> a + "\n\n" + b)
                .orElse("");

        String mode;
        String answerText;
        if (geminiService.isConfigured()) {
            try {
                String generated = geminiService.generateAnswer(question, context.toString());
                if (generated == null || generated.isBlank()) {
                    throw new GeminiService.EmptyAnswerException("Gemini API returned an empty answer");
                }
                answerText = generated.trim();
                mode = "gemini";
            } catch (GeminiService.EmptyAnswerException e) {
                mode = "extractive";
                answerText = "Gemini returned an empty response — showing the most relevant document excerpts:\n\n"
                        + extractive;
            } catch (IllegalStateException e) {
                throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, e.getMessage(), e);
            }
        } else {
            mode = "extractive";
            answerText = "Gemini API key not configured — showing the most relevant document excerpts:\n\n"
                    + extractive;
        }

        return new AskResponse(answerText, mode, resolvedDocumentId, index.fileName, citations);
    }

    private DocumentIndex resolveIndex(Long documentId, User owner) {
        DocumentIndex cached = indexCache.get(documentId);
        if (cached != null) return cached;
        Document doc = documentService.findForOwner(documentId, owner);
        return rebuildIndex(doc);
    }

    private DocumentIndex rebuildIndex(Document doc) {
        Path path = Path.of(doc.getFilePath());
        if (!Files.exists(path)) return null;
        try {
            DocumentIndex index = buildIndex(doc.getId(), doc.getFileName(), path);
            if (index != null) cacheIndex(doc.getId(), index);
            return index;
        } catch (IOException e) {
            return null;
        }
    }

    // Builds page-aware chunks from the PDF so each citation can link to an exact page.
    private DocumentIndex buildIndex(Long documentId, String fileName, Path path) throws IOException {
        List<String> pages = PdfUtil.extractPages(path);
        List<String> chunks = new ArrayList<>();
        List<Integer> chunkPages = new ArrayList<>();
        int textLength = 0;
        int pageCount = pages.size();
        for (int p = 0; p < pages.size(); p++) {
            String pageText = pages.get(p);
            textLength += pageText.length();
            List<String> pageChunks = TextChunker.chunkText(pageText, chunkSize);
            for (String chunk : pageChunks) {
                chunks.add(chunk);
                chunkPages.add(p + 1); // 1-based PDF page
            }
        }
        List<Map<String, Integer>> embeddings = new ArrayList<>(chunks.size());
        for (String chunk : chunks) embeddings.add(EmbeddingUtil.getWordFrequency(chunk));
        return new DocumentIndex(documentId, fileName, chunks, embeddings, chunkPages, textLength, pageCount);
    }

    private void cacheIndex(Long id, DocumentIndex index) {
        if (indexCache.size() >= MAX_CACHED_INDEXES) {
            indexCache.keySet().stream().findFirst().ifPresent(indexCache::remove);
        }
        indexCache.put(id, index);
    }

    private static String excerpt(String text, int max) {
        String clean = text.replaceAll("\\s+", " ").trim();
        return clean.length() <= max ? clean : clean.substring(0, max) + "...";
    }

    private static double round(double value) {
        return Math.round(value * 1000.0) / 1000.0;
    }

    private static final class DocumentIndex {
        final Long documentId;
        final String fileName;
        final List<String> chunks;
        final List<Map<String, Integer>> embeddings;
        final List<Integer> chunkPages;
        final int textLength;
        final int pageCount;

        DocumentIndex(Long documentId, String fileName, List<String> chunks,
                      List<Map<String, Integer>> embeddings, List<Integer> chunkPages, int textLength, int pageCount) {
            this.documentId = documentId;
            this.fileName = fileName;
            this.chunks = chunks;
            this.embeddings = embeddings;
            this.chunkPages = chunkPages;
            this.textLength = textLength;
            this.pageCount = pageCount;
        }
    }

    private record ScoredChunk(int chunkIndex, double score, String text) {}
}
