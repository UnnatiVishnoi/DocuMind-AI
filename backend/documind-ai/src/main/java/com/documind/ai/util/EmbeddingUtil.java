package com.documind.ai.util;

import java.util.HashMap;
import java.util.Map;
import java.util.Set;

// word-frequency vectors + cosine similarity for lexical retrieval

public class EmbeddingUtil {

    private static final Set<String> STOP_WORDS = Set.of(
            "a", "an", "and", "are", "as", "at", "be", "by", "for", "from", "has", "have",
            "in", "is", "it", "its", "of", "on", "or", "that", "the", "this", "to", "was",
            "were", "what", "when", "where", "which", "who", "why", "with", "do", "does",
            "did", "can", "you", "your", "please", "about", "tell", "me", "i", "we"
    );

    public static Map<String, Integer> getWordFrequency(String text) {
        Map<String, Integer> freq = new HashMap<>();
        if (text == null || text.isBlank()) {
            return freq;
        }
        String[] words = text.toLowerCase().split("\\W+");
        for (String word : words) {
            if (word.length() < 2 || STOP_WORDS.contains(word)) continue;
            String token = word.endsWith("s") && word.length() > 3 ? word.substring(0, word.length() - 1) : word;
            freq.put(token, freq.getOrDefault(token, 0) + 1);
        }
        return freq;
    }

    public static double cosineSimilarity(Map<String, Integer> a, Map<String, Integer> b) {
        if (a.isEmpty() || b.isEmpty()) return 0.0;

        double dot = 0.0;
        double normA = 0.0;
        double normB = 0.0;

        for (Map.Entry<String, Integer> entry : a.entrySet()) {
            Integer other = b.get(entry.getKey());
            if (other != null) {
                dot += (double) entry.getValue() * other;
            }
        }
        for (int val : a.values()) normA += (double) val * val;
        for (int val : b.values()) normB += (double) val * val;

        return dot / (Math.sqrt(normA) * Math.sqrt(normB) + 1e-10);
    }
}
