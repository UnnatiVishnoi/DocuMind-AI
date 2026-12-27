package com.documind.ai.controller;

import com.documind.ai.entity.Document;
import com.documind.ai.repository.DocumentRepository;
import com.documind.ai.repository.UserRepository;
import com.documind.ai.service.GeminiService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.file.Files;
import java.nio.file.Path;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "spring.datasource.url=jdbc:h2:mem:documind_auth_test;DB_CLOSE_DELAY=-1",
        "documind.upload-dir=./target/test-uploads"
})
class DocumentControllerIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private ObjectMapper objectMapper;
    @Autowired private UserRepository userRepository;
    @Autowired private DocumentRepository documentRepository;

    @MockBean private GeminiService geminiService;

    private byte[] makePdf(String line) throws Exception {
        try (PDDocument document = new PDDocument()) {
            PDPage page = new PDPage();
            document.addPage(page);
            try (PDPageContentStream cs = new PDPageContentStream(document, page)) {
                cs.beginText();
                cs.setFont(PDType1Font.HELVETICA, 11);
                cs.newLineAtOffset(50, 700);
                cs.showText(line);
                cs.endText();
            }
            java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
            document.save(out);
            return out.toByteArray();
        }
    }

    private String signup(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/users/signup")
                        .contentType("application/json")
                        .content(String.format("{\"name\":\"User\",\"email\":\"%s\",\"password\":\"%s\"}", email, password)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode body = objectMapper.readTree(result.getResponse().getContentAsString());
        assertFalse(body.has("password"));
        return body.get("token").asText();
    }

    @Test
    void bcryptAuthTokensAndOwnerIsolation() throws Exception {
        String alice = signup("alice@example.com", "s3cret-pass");
        String bob = signup("bob@example.com", "another-pass");

        // Passwords are BCrypt-hashed, never plaintext
        assertTrue(userRepository.findByEmail("alice@example.com").orElseThrow()
                .getPassword().startsWith("$2"));

        // Login works with correct password, fails with wrong password
        MvcResult login = mockMvc.perform(post("/api/users/login").contentType("application/json")
                        .content("{\"email\":\"alice@example.com\",\"password\":\"s3cret-pass\"}"))
                .andExpect(status().isOk()).andReturn();
        assertFalse(objectMapper.readTree(login.getResponse().getContentAsString()).has("password"));
        mockMvc.perform(post("/api/users/login").contentType("application/json")
                        .content("{\"email\":\"alice@example.com\",\"password\":\"wrong\"}"))
                .andExpect(status().isUnauthorized());

        // Unauthenticated access to all document APIs is rejected
        mockMvc.perform(get("/api/docs")).andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/docs/ask").param("question", "hello")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/docs/health")).andExpect(status().isOk());

        when(geminiService.isConfigured()).thenReturn(true);
        when(geminiService.generateAnswer(anyString(), anyString()))
                .thenReturn("The project code name is Aurora.");

        MockMultipartFile pdf = new MockMultipartFile("file", "brief.pdf",
                "application/pdf", makePdf("Project Aurora code name. Project Aurora launch date is March 2027."));
        MvcResult uploadResult = mockMvc.perform(multipart("/api/docs/upload").file(pdf)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + alice))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode doc = objectMapper.readTree(uploadResult.getResponse().getContentAsString());
        long id = doc.get("id").asLong();
        assertTrue(doc.get("chunkCount").asInt() > 0);
        assertEquals(1, doc.get("pageCount").asInt());
        assertTrue(Files.exists(Path.of(doc.get("filePath").asText())));

        // Bob cannot see, read, download, ask about or delete Alice's document
        mockMvc.perform(get("/api/docs").header(HttpHeaders.AUTHORIZATION, "Bearer " + bob))
                .andExpect(status().isOk())
                .andExpect(result -> assertEquals(0, objectMapper.readTree(result.getResponse().getContentAsString()).size()));
        mockMvc.perform(get("/api/docs/{id}", id).header(HttpHeaders.AUTHORIZATION, "Bearer " + bob))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/docs/{id}/file", id).header(HttpHeaders.AUTHORIZATION, "Bearer " + bob))
                .andExpect(status().isNotFound());
        mockMvc.perform(post("/api/docs/ask").header(HttpHeaders.AUTHORIZATION, "Bearer " + bob)
                        .contentType("application/json")
                        .content("{\"question\":\"code name\",\"documentId\":" + id + "}"))
                .andExpect(status().isNotFound());
        mockMvc.perform(delete("/api/docs/{id}", id).header(HttpHeaders.AUTHORIZATION, "Bearer " + bob))
                .andExpect(status().isNotFound());

        // Legacy unowned rows are never exposed to anyone
        Document legacy = new Document();
        legacy.setOwner(null);
        legacy.setFileName("legacy.pdf");
        legacy.setFilePath("./target/test-uploads/legacy.pdf");
        documentRepository.save(legacy);
        mockMvc.perform(get("/api/docs").header(HttpHeaders.AUTHORIZATION, "Bearer " + alice))
                .andExpect(result -> assertEquals(1, objectMapper.readTree(result.getResponse().getContentAsString()).size()));

        // Alice can ask, get citations and page numbers, and stream the PDF
        MvcResult askResult = mockMvc.perform(post("/api/docs/ask")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + alice)
                        .contentType("application/json")
                        .content("{\"question\":\"What is the project code name?\",\"documentId\":" + id + "}"))
                .andExpect(status().isOk()).andReturn();
        JsonNode answer = objectMapper.readTree(askResult.getResponse().getContentAsString());
        assertEquals("The project code name is Aurora.", answer.get("answer").asText());
        assertEquals("gemini", answer.get("mode").asText());
        assertEquals(id, answer.get("documentId").asLong());
        assertTrue(answer.get("citations").size() > 0);
        assertEquals(1, answer.get("citations").get(0).get("page").asInt());

        MvcResult fileResult = mockMvc.perform(get("/api/docs/{id}/file", id)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + alice))
                .andExpect(status().isOk()).andReturn();
        assertTrue(fileResult.getResponse().getContentType().contains("application/pdf"));
        assertEquals("%PDF", new String(fileResult.getResponse().getContentAsByteArray(), 0, 4));
        mockMvc.perform(get("/api/docs/{id}/file", id).param("download", "true")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + alice))
                .andExpect(status().isOk());

        // Logout revokes the token
        mockMvc.perform(post("/api/users/logout").header(HttpHeaders.AUTHORIZATION, "Bearer " + alice))
                .andExpect(status().isOk());
        mockMvc.perform(get("/api/docs").header(HttpHeaders.AUTHORIZATION, "Bearer " + alice))
                .andExpect(status().isUnauthorized());

        // Bob's token still works; he deletes his own (nonexistent) doc -> 404, Alice's doc still intact
        assertNotNull(documentRepository.findById(id).orElse(null));
        mockMvc.perform(delete("/api/docs/{id}", id).header(HttpHeaders.AUTHORIZATION, "Bearer " + bob))
                .andExpect(status().isNotFound());
    }

    @Test
    void fallsBackToExtractiveAnswerWhenGeminiReturnsEmptyResponse() throws Exception {
        String token = signup("fallback@example.com", "password123");
        when(geminiService.isConfigured()).thenReturn(true);
        when(geminiService.generateAnswer(anyString(), anyString()))
                .thenThrow(new GeminiService.EmptyAnswerException("Gemini API returned an empty answer"));

        MockMultipartFile pdf = new MockMultipartFile("file", "fallback.pdf",
                "application/pdf", makePdf("Fallback document mentions Jupiter mission deadline 2028."));
        JsonNode doc = objectMapper.readTree(mockMvc.perform(multipart("/api/docs/upload").file(pdf)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        long id = doc.get("id").asLong();

        JsonNode answer = objectMapper.readTree(mockMvc.perform(post("/api/docs/ask")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType("application/json")
                        .content("{\"question\":\"Jupiter mission deadline\",\"documentId\":" + id + "}"))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());

        assertEquals("extractive", answer.get("mode").asText());
        assertTrue(answer.get("answer").asText().contains("Jupiter mission deadline 2028"));
        assertTrue(answer.get("citations").size() > 0);
    }

    @Test
    void inMemoryIndexAndRetrievalNeverCrossUserBoundaries() throws Exception {
        String alice = signup("index-alice@example.com", "password123");
        String bob = signup("index-bob@example.com", "password123");

        // Return the retrieved context directly so the test proves which chunks reached the answer engine.
        when(geminiService.isConfigured()).thenReturn(true);
        when(geminiService.generateAnswer(anyString(), anyString()))
                .thenAnswer(inv -> inv.getArgument(1).toString());

        long aliceId = uploadPdf(alice, "alice.pdf", "ALICESECRET Zebra quantum ledger");
        long bobId = uploadPdf(bob, "bob.pdf", "BOBSECRET Mango harbor beacon");

        // Both documents are now in the in-memory index cache.
        String aliceContext = askContext(alice, aliceId, "ALICESECRET Zebra quantum ledger");
        assertTrue(aliceContext.contains("ALICESECRET"));
        assertFalse(aliceContext.contains("BOBSECRET"));

        String bobContext = askContext(bob, bobId, "BOBSECRET Mango harbor beacon");
        assertTrue(bobContext.contains("BOBSECRET"));
        assertFalse(bobContext.contains("ALICESECRET"));

        // Without an explicit id, the caller's own most recent document is used.
        String bobImplicit = askContext(bob, null, "BOBSECRET Mango harbor beacon");
        assertTrue(bobImplicit.contains("BOBSECRET"));
        assertFalse(bobImplicit.contains("ALICESECRET"));

        // Bob cannot target Alice's cached index by id.
        mockMvc.perform(post("/api/docs/ask").header(HttpHeaders.AUTHORIZATION, "Bearer " + bob)
                        .contentType("application/json")
                        .content("{\"question\":\"ALICESECRET\",\"documentId\":" + aliceId + "}"))
                .andExpect(status().isNotFound());
    }

    private long uploadPdf(String token, String fileName, String text) throws Exception {
        MockMultipartFile pdf = new MockMultipartFile("file", fileName,
                "application/pdf", makePdf(text));
        MvcResult result = mockMvc.perform(multipart("/api/docs/upload").file(pdf)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isOk()).andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("id").asLong();
    }

    private String askContext(String token, Long documentId, String question) throws Exception {
        String body = documentId == null
                ? String.format("{\"question\":\"%s\"}", question)
                : String.format("{\"question\":\"%s\",\"documentId\":%d}", question, documentId);
        MvcResult result = mockMvc.perform(post("/api/docs/ask")
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token)
                        .contentType("application/json")
                        .content(body))
                .andExpect(status().isOk()).andReturn();
        JsonNode node = objectMapper.readTree(result.getResponse().getContentAsString());
        assertTrue(node.get("citations").size() > 0);
        for (JsonNode c : node.get("citations")) {
            assertNotNull(c.get("page"));
        }
        return node.get("answer").asText();
    }

    @Test
    void rejectsNonPdfUploads() throws Exception {
        String token = signup("upload@example.com", "password123");
        MockMultipartFile fake = new MockMultipartFile("file", "notes.txt",
                "text/plain", "not a pdf".getBytes());
        mockMvc.perform(multipart("/api/docs/upload").file(fake)
                        .header(HttpHeaders.AUTHORIZATION, "Bearer " + token))
                .andExpect(status().isBadRequest());
    }
}
