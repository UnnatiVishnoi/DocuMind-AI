package com.documind.ai.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

// stores uploaded PDF metadata in the database
// extracted chunks/embeddings are kept in memory keyed by this document's id

@Entity
@Data
@NoArgsConstructor
@AllArgsConstructor
@Table(name = "documents")
public class Document {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    private String fileName; // original display name of the uploaded file

    private String filePath; // path where the PDF is saved on disk

    @Column(nullable = false)
    private int chunkCount = 0;

    @Column(nullable = false)
    private int textLength = 0;

    @Column(nullable = false, columnDefinition = "integer default 0")
    private int pageCount = 0;

    // Nullable only for backward-compatible schema migration; all queries require
    // a matching owner, so legacy unowned rows are never exposed.
    @JsonIgnore
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "owner_id")
    private User owner;

    @Column(nullable = false, updatable = false)
    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        if (createdAt == null) {
            createdAt = LocalDateTime.now();
        }
    }
}
