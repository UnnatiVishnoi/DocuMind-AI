package com.documind.ai.util;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.font.PDType1Font;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class PipelineUtilTest {

    @TempDir
    Path tempDir;

    @Test
    void extractsTextChunksAndRanksSimilarity() throws Exception {
        Path pdf = tempDir.resolve("sample.pdf");
        try (PDDocument document = new PDDocument()) {
            PDPage page = new PDPage();
            document.addPage(page);
            try (PDPageContentStream cs = new PDPageContentStream(document, page)) {
                cs.beginText();
                cs.setFont(PDType1Font.HELVETICA, 12);
                cs.newLineAtOffset(50, 700);
                cs.showText("DocuMind AI quarterly deadline is 31 December 2026.");
                cs.endText();
            }
            document.save(pdf.toFile());
        }

        String text = PdfUtil.extractText(pdf);
        assertTrue(text.contains("DocuMind AI"));
        assertTrue(text.contains("31 December 2026"));

        List<String> chunks = TextChunker.chunkText(text, 40);
        assertFalse(chunks.isEmpty());
        assertTrue(chunks.stream().allMatch(c -> c.length() <= 40));

        Map<String, Integer> query = EmbeddingUtil.getWordFrequency("quarterly deadline");
        Map<String, Integer> relevant = EmbeddingUtil.getWordFrequency("quarterly deadline is 31 December");
        Map<String, Integer> unrelated = EmbeddingUtil.getWordFrequency("banana bicycle telescope");

        double relevantScore = EmbeddingUtil.cosineSimilarity(query, relevant);
        double unrelatedScore = EmbeddingUtil.cosineSimilarity(query, unrelated);
        assertTrue(relevantScore > unrelatedScore);
        assertTrue(relevantScore > 0.1);
        assertEquals(0.0, unrelatedScore, 1e-6);
    }
}
