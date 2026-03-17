package com.myapps.healthcare.service;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.UUID;

/**
 * Service for managing profile picture uploads.
 * Stores files on the local filesystem and manages file access.
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class ProfilePictureService {

    @Value("${medichotu.uploads.directory:uploads/profile-pictures}")
    private String uploadDirectory;

    @Value("${medichotu.uploads.max-size:2097152}") // 2MB default
    private long maxFileSize;

    private static final long MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2MB
    private static final String[] ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png", "gif"};
    private static final String[] ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/gif"};

    /**
     * Uploads a profile picture and returns the URL/path.
     * Validates file size, type, and creates necessary directories.
     *
     * @param file The image file to upload
     * @param userId The ID of the user uploading the picture
     * @return URL/path where the picture is stored
     * @throws IllegalArgumentException if file is invalid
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

        // Create upload directory if it doesn't exist
        Path uploadPath = Paths.get(uploadDirectory);
        Files.createDirectories(uploadPath);

        // Generate unique filename
        String uniqueFilename = userId + "_" + UUID.randomUUID() + "." + fileExtension;
        Path filePath = uploadPath.resolve(uniqueFilename);

        // Save file
        file.transferTo(filePath.toFile());
        log.info("✅ Profile picture uploaded for user {}: {}", userId, uniqueFilename);

        // Return relative URL path for API access
        return "/api/uploads/profile-pictures/" + uniqueFilename;
    }

    /**
     * Deletes a profile picture file.
     *
     * @param pictureUrl The URL/filename to delete
     * @return true if deletion was successful
     */
    public boolean deleteProfilePicture(String pictureUrl) {
        if (pictureUrl == null || pictureUrl.isEmpty()) {
            return false;
        }

        // Extract filename from URL
        String filename = pictureUrl.substring(pictureUrl.lastIndexOf('/') + 1);
        Path filePath = Paths.get(uploadDirectory, filename);

        try {
            if (Files.exists(filePath)) {
                Files.delete(filePath);
                log.info("✅ Profile picture deleted: {}", filename);
                return true;
            }
        } catch (IOException e) {
            log.error("❌ Failed to delete profile picture: {} — {}", filename, e.getMessage());
        }
        return false;
    }

    /**
     * Gets the full file path for a profile picture.
     *
     * @param filename The filename to retrieve
     * @return File object if it exists, null otherwise
     */
    public File getProfilePictureFile(String filename) {
        Path filePath = Paths.get(uploadDirectory, filename);
        if (Files.exists(filePath)) {
            return filePath.toFile();
        }
        return null;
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
