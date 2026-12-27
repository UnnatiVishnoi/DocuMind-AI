package com.documind.ai.service;

import com.documind.ai.entity.Document;
import com.documind.ai.entity.User;
import com.documind.ai.repository.DocumentRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class DocumentService {

    private final DocumentRepository documentRepository;

    public DocumentService(DocumentRepository documentRepository) {
        this.documentRepository = documentRepository;
    }

    public Document saveDocument(Document doc) {
        return documentRepository.save(doc);
    }

    public List<Document> findAllForOwner(User owner) {
        return documentRepository.findAllByOwnerIdOrderByCreatedAtDesc(owner.getId());
    }

    // Never reveals whether a document id exists for another user.
    public Document findForOwner(Long id, User owner) {
        return documentRepository.findByIdAndOwnerId(id, owner.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Document not found"));
    }

    public void deleteById(Long id) {
        documentRepository.deleteById(id);
    }
}
