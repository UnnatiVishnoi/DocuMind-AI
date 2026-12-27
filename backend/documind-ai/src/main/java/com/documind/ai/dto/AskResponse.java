package com.documind.ai.dto;

import lombok.*;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class AskResponse {
    private String answer;
    private String mode; // "gemini" or "extractive"
    private Long documentId;
    private String fileName;
    private List<Citation> citations;
}
