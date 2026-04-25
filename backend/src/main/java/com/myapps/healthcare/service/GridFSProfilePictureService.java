package com.myapps.healthcare.service;

import com.mongodb.client.gridfs.model.GridFSFile;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.bson.types.ObjectId;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.gridfs.GridFsTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.util.UUID;

/**
 * Service for managing profile picture uploads using MongoDB GridFS.
 * Files are stored directly in MongoDB, persisting across container restarts.
 * Perfect for Render deployment with MongoDB Atlas.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class GridFSProfilePictureService {

    private final GridFsTemplate gridFsTemplate;

    private static final long MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2MB
    private static final String[] ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png", "gif"};
    private static final String[] ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/gif"};

    /**
     * Uploads a profile picture to MongoDB GridFS and returns the file ID.
     * Validates file size, type, and extension.
     *
     * @param file The image file to upload
     * @param userId The ID of the user uploading the picture
     * @return MongoDB ObjectId of the stored file as String
     * @throws IllegalArgumentException if file is invalid
     * @throws IOException if upload fails
     */
    public String uploadProfilePicture(MultipartFile file, String userId) throws IOException {
        // Validate file
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("File is empty.");
        }

        // Validate file size
        if (file.getSize() > MAX_FILE_SIZE_BYTES) {
            throw new IllegalArgumentException("File size exceeds 2MB limit.");
        }

        // Validate file type
        String contentType = file.getContentType();
        if (!isAllowedMimeType(contentType)) {
            throw new IllegalArgumentException("File type not allowed. Allowed types: JPG, PNG, GIF.");
        }

        String originalFilename = file.getOriginalFilename();
        String fileExtension = getFileExtension(originalFilename);
        if (!isAllowedExtension(fileExtension)) {
            throw new IllegalArgumentException("File extension not allowed. Allowed: jpg, jpeg, png, gif.");
        }

        try {
            // Generate unique filename with metadata
            String uniqueFilename = userId + "_" + UUID.randomUUID() + "." + fileExtension;
            
            // Store file in GridFS with custom filename and metadata
            Object fileId = gridFsTemplate.store(
                file.getInputStream(),
                uniqueFilename,
                contentType
            );

            log.info("✅ Profile picture uploaded to GridFS for user {}: {}", userId, fileId);

            // Return the ObjectId as String for retrieval
            return fileId.toString();
        } catch (IOException e) {
            log.error("❌ Failed to upload profile picture to GridFS: {}", e.getMessage());
            throw new IOException("Failed to upload file to GridFS", e);
        }
    }

    /**
     * Retrieves a profile picture file from GridFS by ID.
     *
     * @param fileId The MongoDB ObjectId of the file (as String)
     * @return InputStream of the file, or null if not found
     */
    public InputStream getProfilePictureInputStream(String fileId) {
        try {
            log.info("🔍 GridFS Retrieve - Input fileId: {} (type: {})", fileId, fileId.getClass().getSimpleName());
            
            // Convert string to ObjectId for MongoDB query
            ObjectId objectId = new ObjectId(fileId);
            log.info("✅ ObjectId converted successfully: {}", objectId);
            
            // Query GridFS for the file
            GridFSFile gridFsFile = gridFsTemplate.findOne(new Query(Criteria.where("_id").is(objectId)));
            
            if (gridFsFile == null) {
                log.warn("❌ Profile picture NOT FOUND in GridFS");
                log.warn("   - Searched for _id: {}", objectId);
                log.warn("   - Try querying MongoDB: db.fs.files.findOne({{ '_id': ObjectId('{}') }})", fileId);
                return null;
            }

            log.info("✅ GridFS File found!");
            log.info("   - Filename: {}", gridFsFile.getFilename());
            log.info("   - Size: {} bytes", gridFsFile.getLength());
            log.info("   - Upload Date: {}", gridFsFile.getUploadDate());
            
            InputStream stream = gridFsTemplate.getResource(gridFsFile).getInputStream();
            log.info("✅ InputStream retrieved successfully");
            return stream;
        } catch (IllegalArgumentException e) {
            log.warn("❌ Invalid ObjectId format: {}", fileId);
            log.warn("   - Error: {}", e.getMessage());
            return null;
        } catch (Exception e) {
            log.error("❌ Failed to retrieve profile picture from GridFS: {}", e.getMessage(), e);
            return null;
        }
    }

    /**
     * Gets file metadata for a profile picture in GridFS.
     *
     * @param fileId The MongoDB ObjectId of the file (as String)
     * @return GridFSFile metadata, or null if not found
     */
    public GridFSFile getProfilePictureMetadata(String fileId) {
        try {
            // Convert string to ObjectId for MongoDB query
            ObjectId objectId = new ObjectId(fileId);
            log.debug("🔍 Fetching metadata for fileId: {}", fileId);
            
            GridFSFile metadata = gridFsTemplate.findOne(new Query(Criteria.where("_id").is(objectId)));
            if (metadata != null) {
                log.debug("✅ Metadata found - Filename: {}, Size: {}", metadata.getFilename(), metadata.getLength());
            } else {
                log.debug("❌ Metadata not found for fileId: {}", fileId);
            }
            return metadata;
        } catch (IllegalArgumentException e) {
            log.warn("Invalid ObjectId format: {}", fileId);
            return null;
        } catch (Exception e) {
            log.warn("Failed to retrieve metadata for file {}: {}", fileId, e.getMessage());
            return null;
        }
    }

    /**
     * Deletes a profile picture from GridFS by ID.
     *
     * @param fileId The MongoDB ObjectId of the file (as String)
     * @return true if deletion was successful, false otherwise
     */
    public boolean deleteProfilePicture(String fileId) {
        if (fileId == null || fileId.isEmpty()) {
            return false;
        }

        try {
            // Convert string to ObjectId for MongoDB query
            ObjectId objectId = new ObjectId(fileId);
            gridFsTemplate.delete(new Query(Criteria.where("_id").is(objectId)));
            log.info("✅ Profile picture deleted from GridFS: {}", fileId);
            return true;
        } catch (IllegalArgumentException e) {
            log.warn("Invalid ObjectId format for deletion: {}", fileId);
            return false;
        } catch (Exception e) {
            log.error("❌ Failed to delete profile picture from GridFS: {}", e.getMessage());
            return false;
        }
    }

    // ========== VALIDATION HELPERS ==========

    private boolean isAllowedMimeType(String contentType) {
        if (contentType == null) return false;
        for (String allowedType : ALLOWED_MIME_TYPES) {
            if (contentType.equalsIgnoreCase(allowedType)) {
                return true;
            }
        }
        return false;
    }

    private boolean isAllowedExtension(String extension) {
        if (extension == null) return false;
        for (String allowed : ALLOWED_EXTENSIONS) {
            if (extension.equalsIgnoreCase(allowed)) {
                return true;
            }
        }
        return false;
    }

    private String getFileExtension(String filename) {
        if (filename == null || !filename.contains(".")) {
            return "";
        }
        return filename.substring(filename.lastIndexOf('.') + 1).toLowerCase();
    }
}
