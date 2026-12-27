package com.documind.ai.util;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;

import java.io.File;
import java.io.IOException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;

// extracts text from PDF files using Apache PDFBox

public class PdfUtil {

    public static String extractText(String filePath) throws IOException {
        return extractText(Path.of(filePath));
    }

    public static String extractText(Path filePath) throws IOException {
        File file = filePath.toFile();
        try (PDDocument document = PDDocument.load(file)) {
            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setSortByPosition(true);
            return stripper.getText(document);
        }
    }

    // PDFTextStripper separates pages with form-feed characters.
    // Returns one text entry per page so chunks can carry exact page numbers for citations.
    public static List<String> extractPages(Path filePath) throws IOException {
        String text = extractText(filePath);
        String[] raw = text.split("\f", -1);
        List<String> pages = new ArrayList<>();
        for (String part : raw) {
            if (!part.isBlank()) {
                pages.add(part.trim());
            }
        }
        return pages;
    }
}
