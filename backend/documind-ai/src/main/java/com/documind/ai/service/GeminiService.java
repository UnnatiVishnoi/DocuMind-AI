package com.documind.ai.service;

import com.google.gson.JsonArray;
import com.google.gson.JsonObject;
import com.google.gson.JsonParser;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;

// Calls the Google Gemini generateContent REST API.
// The API key is supplied via GEMINI_API_KEY (environment variable or Spring property);
// no key is ever hardcoded in source control.

@Service
public class GeminiService {

    private final String apiKey;
    private final String model;
    private final HttpClient httpClient;

    public GeminiService(
            @Value("${documind.gemini.api-key:}") String apiKey,
            @Value("${documind.gemini.model:gemini-3.5-flash-lite}") String model) {
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.model = model == null || model.isBlank() ? "gemini-3.5-flash-lite" : model.trim();
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
    }

    // Raised when Gemini returns an empty or malformed payload (as opposed to an HTTP/transport error).
    public static class EmptyAnswerException extends IllegalStateException {
        public EmptyAnswerException(String message) {
            super(message);
        }
    }

    public boolean isConfigured() {
        return !apiKey.isEmpty();
    }

    public String generateAnswer(String question, String context) {
        if (!isConfigured()) {
            throw new IllegalStateException("GEMINI_API_KEY is not configured");
        }

        String prompt = "You are DocuMind AI, a document intelligence assistant. "
                + "Answer the user's question using ONLY the document excerpts below. "
                + "Be concise and accurate. If the excerpts do not contain the answer, "
                + "say that the answer is not present in the provided document.\n\n"
                + "Document excerpts:\n" + context + "\n\n"
                + "Question: " + question;

        JsonObject requestBody = new JsonObject();
        JsonArray contents = new JsonArray();
        JsonObject content = new JsonObject();
        JsonArray parts = new JsonArray();
        JsonObject part = new JsonObject();
        part.addProperty("text", prompt);
        parts.add(part);
        content.add("parts", parts);
        contents.add(content);
        requestBody.add("contents", contents);

        // If the configured model was deprecated or temporarily unavailable, retry once
        // with the known-good lightweight model before reporting an error.
        List<String> models = model.equals("gemini-3.5-flash-lite")
                ? List.of(model)
                : List.of(model, "gemini-3.5-flash-lite");
        IllegalStateException lastError = null;

        for (String candidateModel : models) {
            try {
                return callGemini(candidateModel, requestBody.toString(), apiKey);
            } catch (IllegalStateException e) {
                lastError = e;
            }
        }
        throw lastError;
    }

    private String callGemini(String candidateModel, String body, String key) {
        String url = "https://generativelanguage.googleapis.com/v1beta/models/"
                + URLEncoder.encode(candidateModel, StandardCharsets.UTF_8)
                + ":generateContent?key="
                + URLEncoder.encode(key, StandardCharsets.UTF_8);

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .timeout(Duration.ofSeconds(30))
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body, StandardCharsets.UTF_8))
                .build();

        try {
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                String reason = response.body();
                if (reason != null && reason.length() > 400) {
                    reason = reason.substring(0, 400);
                }
                throw new IllegalStateException("Gemini API returned HTTP " + response.statusCode()
                        + ": " + (reason == null ? "" : reason));
            }

            return extractAnswer(response.body());
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Gemini request interrupted", e);
        } catch (java.io.IOException e) {
            throw new IllegalStateException("Could not reach Gemini API: " + e.getMessage(), e);
        }
    }

    // Null-safe extraction of candidates[0].content.parts[].text.
    // Throws EmptyAnswerException for empty, missing or malformed answer payloads.
    static String extractAnswer(String body) {
        try {
            JsonObject root = JsonParser.parseString(body).getAsJsonObject();
            JsonArray candidates = root.getAsJsonArray("candidates");
            if (candidates == null || candidates.isEmpty() || candidates.get(0).isJsonNull()) {
                throw new EmptyAnswerException("Gemini API returned no candidates");
            }
            JsonObject first = candidates.get(0).getAsJsonObject();
            JsonObject generatedContent = first.getAsJsonObject("content");
            if (generatedContent == null) {
                throw new EmptyAnswerException("Gemini API returned an empty answer");
            }
            JsonArray responseParts = generatedContent.getAsJsonArray("parts");
            if (responseParts == null || responseParts.isEmpty()) {
                throw new EmptyAnswerException("Gemini API returned an empty answer");
            }
            StringBuilder answer = new StringBuilder();
            for (int i = 0; i < responseParts.size(); i++) {
                JsonObject p = responseParts.get(i).getAsJsonObject();
                if (p.has("text") && p.get("text").isJsonPrimitive() && !p.get("text").isJsonNull()) {
                    answer.append(p.get("text").getAsString());
                }
            }
            String result = answer.toString().trim();
            if (result.isEmpty()) {
                throw new EmptyAnswerException("Gemini API returned an empty answer");
            }
            return result;
        } catch (EmptyAnswerException e) {
            throw e;
        } catch (RuntimeException e) {
            throw new EmptyAnswerException("Gemini API returned a malformed response: " + e.getMessage());
        }
    }
}
