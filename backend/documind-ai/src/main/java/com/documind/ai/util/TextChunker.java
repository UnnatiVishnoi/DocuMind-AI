package com.documind.ai.util;

import java.util.ArrayList;
import java.util.List;

// splits large text into smaller chunks for retrieval and LLM context

public class TextChunker {

    public static List<String> chunkText(String text, int chunkSize) {
        List<String> chunks = new ArrayList<>();
        if (text == null || text.isBlank() || chunkSize <= 0) {
            return chunks;
        }

        String normalized = text.replace("\r\n", "\n").trim();
        int start = 0;
        while (start < normalized.length()) {
            int end = Math.min(start + chunkSize, normalized.length());
            String piece = normalized.substring(start, end).trim();
            if (!piece.isEmpty()) {
                chunks.add(piece);
            }
            start = end;
        }
        return chunks;
    }
}
