package com.myapps.healthcare.controller;

import com.myapps.healthcare.service.GridFSProfilePictureService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;

/**
 * File Serve Controller
 * Public endpoint for serving files from GridFS
 * No authentication required
 */
@RestController
@RequestMapping("/api/uploads")
@RequiredArgsConstructor
@Slf4j
public class FileServeController {

    private final GridFSProfilePictureService gridFsProfilePictureService;

    /**
     * Public: Get profile picture from GridFS by ID
     * Path: GET /api/uploads/profile-pictures/{fileId}
     * No authentication required (public view)
     */
    @GetMapping("/profile-pictures/{fileId}")
    public ResponseEntity<Resource> getProfilePicture(@PathVariable String fileId) {
        try {
            log.info("🔍 Fetching profile picture: {}", fileId);
            
            // Get metadata first to get file size
            var metadata = gridFsProfilePictureService.getProfilePictureMetadata(fileId);
            if (metadata == null) {
                log.warn("❌ Profile picture metadata not found in GridFS: {}", fileId);
                return ResponseEntity.notFound().build();
            }

            log.info("✅ Picture metadata retrieved - Filename: {}, Size: {} bytes", metadata.getFilename(), metadata.getLength());

            // Now get the stream
            InputStream pictureStream = gridFsProfilePictureService.getProfilePictureInputStream(fileId);
            if (pictureStream == null) {
                log.warn("❌ Profile picture stream not found in GridFS: {}", fileId);
                return ResponseEntity.notFound().build();
            }

            log.info("✅ Picture stream retrieved");

            // FIX: Convert stream to ByteArray to avoid InputStreamResource lifecycle issues with GridFS
            // This works well for images (max 2MB) and ensures proper streaming to browser
            byte[] imageBytes = readInputStream(pictureStream);
            if (imageBytes.length == 0) {
                log.warn("❌ Profile picture file is empty");
                return ResponseEntity.notFound().build();
            }

            log.info("✅ Picture bytes buffered - Length: {} bytes", imageBytes.length);

            // Determine content type from filename
            String contentType = MediaType.IMAGE_JPEG_VALUE;
            String filename = metadata.getFilename();
            if (filename != null) {
                if (filename.toLowerCase().endsWith(".png")) {
                    contentType = MediaType.IMAGE_PNG_VALUE;
                } else if (filename.toLowerCase().endsWith(".gif")) {
                    contentType = "image/gif";
                } else if (filename.toLowerCase().endsWith(".jpg") || filename.toLowerCase().endsWith(".jpeg")) {
                    contentType = MediaType.IMAGE_JPEG_VALUE;
                } else if (filename.toLowerCase().endsWith(".webp")) {
                    contentType = "image/webp";
                }
            }

            // Use ByteArrayResource instead of InputStreamResource to avoid stream lifecycle issues
            Resource resource = new ByteArrayResource(imageBytes);
            
            ResponseEntity<Resource> response = ResponseEntity.ok()
                    .contentType(MediaType.parseMediaType(contentType))
                    .contentLength(imageBytes.length)
                    .header(HttpHeaders.CACHE_CONTROL, "public, max-age=31536000")
                    .header(HttpHeaders.CONTENT_DISPOSITION, "inline; filename=\"" + filename + "\"")
                    .body(resource);
            
            log.info("✅ Sending profile picture - Type: {}, Size: {} bytes", contentType, imageBytes.length);
            return response;
        } catch (Exception e) {
            log.error("❌ Unexpected error fetching profile picture {}: {}", fileId, e.getMessage(), e);
            return ResponseEntity.internalServerError().build();
        }
    }

    /**
     * Helper: Read InputStream into byte array
     * Safely closes the stream after reading
     */
    private byte[] readInputStream(InputStream inputStream) throws Exception {
        try (ByteArrayOutputStream buffer = new ByteArrayOutputStream()) {
            byte[] data = new byte[8192]; // 8KB chunks
            int nRead;
            while ((nRead = inputStream.read(data, 0, data.length)) != -1) {
                buffer.write(data, 0, nRead);
            }
            buffer.flush();
            return buffer.toByteArray();
        } finally {
            if (inputStream != null) {
                inputStream.close();
                log.debug("✅ InputStream closed safely");
            }
        }
    }
}
