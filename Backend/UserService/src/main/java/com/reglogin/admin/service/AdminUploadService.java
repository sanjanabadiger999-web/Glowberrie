package com.reglogin.admin.service;

import com.reglogin.admin.exception.AdminValidationException;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.util.LinkedHashMap;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Stores admin-uploaded product images on the local filesystem and returns a
 * URL the storefront can load. Only real raster images are accepted; the file
 * type is checked from its magic bytes, not just the browser-supplied MIME type.
 */
@Service
public class AdminUploadService {

    static final long MAX_BYTES = 5L * 1024 * 1024;

    private static final Set<String> ALLOWED_CONTENT_TYPES = Set.of(
            "image/jpeg", "image/png", "image/webp", "image/gif");

    private final Path root;

    public AdminUploadService(@Value("${app.uploads.dir:uploads}") String directory) {
        this.root = Paths.get(directory).toAbsolutePath().normalize();
    }

    public Path getRoot() {
        return root;
    }

    public Map<String, String> storeProductImage(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new AdminValidationException("Choose an image file to upload");
        }
        if (file.getSize() > MAX_BYTES) {
            throw new AdminValidationException("Image must be 5 MB or smaller");
        }
        String contentType = file.getContentType() == null
                ? ""
                : file.getContentType().toLowerCase(Locale.ROOT);
        if (!ALLOWED_CONTENT_TYPES.contains(contentType)) {
            throw new AdminValidationException("Only JPEG, PNG, WEBP or GIF images are allowed");
        }

        byte[] header = readHeader(file);
        String extension = detectExtension(header);
        if (extension == null) {
            throw new AdminValidationException("The uploaded file is not a valid image");
        }

        String filename = UUID.randomUUID().toString().replace("-", "") + "." + extension;
        Path directory = root.resolve("products");
        Path target = directory.resolve(filename).normalize();
        if (!target.startsWith(directory)) {
            throw new AdminValidationException("Invalid upload path");
        }

        try {
            Files.createDirectories(directory);
            try (InputStream in = file.getInputStream()) {
                Files.copy(in, target, StandardCopyOption.REPLACE_EXISTING);
            }
        } catch (IOException ex) {
            throw new IllegalStateException("Could not store the uploaded image", ex);
        }

        String url = ServletUriComponentsBuilder.fromCurrentContextPath()
                .path("/uploads/products/")
                .path(filename)
                .toUriString();

        Map<String, String> result = new LinkedHashMap<>();
        result.put("url", url);
        result.put("filename", filename);
        return result;
    }

    private byte[] readHeader(MultipartFile file) {
        byte[] header = new byte[12];
        try (InputStream in = file.getInputStream()) {
            int read = in.read(header);
            if (read < 4) {
                return new byte[0];
            }
        } catch (IOException ex) {
            throw new IllegalStateException("Could not read the uploaded image", ex);
        }
        return header;
    }

    private String detectExtension(byte[] h) {
        if (h.length >= 3
                && (h[0] & 0xFF) == 0xFF && (h[1] & 0xFF) == 0xD8 && (h[2] & 0xFF) == 0xFF) {
            return "jpg";
        }
        if (h.length >= 8
                && (h[0] & 0xFF) == 0x89 && h[1] == 'P' && h[2] == 'N' && h[3] == 'G'
                && (h[4] & 0xFF) == 0x0D && (h[5] & 0xFF) == 0x0A
                && (h[6] & 0xFF) == 0x1A && (h[7] & 0xFF) == 0x0A) {
            return "png";
        }
        if (h.length >= 6
                && h[0] == 'G' && h[1] == 'I' && h[2] == 'F' && h[3] == '8'
                && (h[4] == '7' || h[4] == '9') && h[5] == 'a') {
            return "gif";
        }
        if (h.length >= 12
                && h[0] == 'R' && h[1] == 'I' && h[2] == 'F' && h[3] == 'F'
                && h[8] == 'W' && h[9] == 'E' && h[10] == 'B' && h[11] == 'P') {
            return "webp";
        }
        return null;
    }
}
