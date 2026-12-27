package com.documind.ai.dto;

import lombok.*;

@Data
@NoArgsConstructor
@AllArgsConstructor
public class Citation {
    private Long documentId;
    private String fileName;
    private int chunkIndex;
    private double score;
    private String excerpt;
    private Integer page; // 1-based PDF page containing this chunk, when available
}
