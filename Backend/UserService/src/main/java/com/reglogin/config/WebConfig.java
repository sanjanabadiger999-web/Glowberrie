package com.reglogin.config;

import com.reglogin.admin.service.AdminUploadService;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Serves admin-uploaded product images from the local uploads directory.
 * The location is resolved once from the same configuration as the uploader.
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

    private final AdminUploadService uploadService;

    public WebConfig(AdminUploadService uploadService) {
        this.uploadService = uploadService;
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        String location = uploadService.getRoot().toUri().toString();
        if (!location.endsWith("/")) {
            location = location + "/";
        }
        registry.addResourceHandler("/uploads/**")
                .addResourceLocations(location);
    }
}
