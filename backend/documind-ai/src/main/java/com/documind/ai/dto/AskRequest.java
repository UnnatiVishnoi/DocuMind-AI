package com.documind.ai.dto;

import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class AskRequest {
    private String question;
    private Long documentId;
}
