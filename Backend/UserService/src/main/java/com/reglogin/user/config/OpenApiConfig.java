package com.reglogin.user.config;

import io.swagger.v3.oas.models.Components;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * OpenAPI description of the GlowBerrie API, served at /v3/api-docs with the
 * Swagger UI at /swagger-ui.html. The Bearer scheme matches the JWT the
 * frontend sends in the Authorization header.
 */
@Configuration
public class OpenApiConfig {

    private static final String BEARER = "bearerAuth";

    @Bean
    public OpenAPI glowberrieOpenApi() {
        return new OpenAPI()
                .info(new Info()
                        .title("GlowBerrie API")
                        .version("1.0.0")
                        .description("""
                                Skincare and beauty storefront API.

                                Public endpoints: catalog browsing, product detail, categories,
                                search, similar products, reviews (read), registration, login,
                                refresh and logout.

                                Authenticated endpoints: /api/me, POST /api/products/{pid}/reviews
                                and the whole /api/cart family. Send the access token as
                                "Authorization: Bearer <token>".
                                """))
                .components(new Components().addSecuritySchemes(BEARER, new SecurityScheme()
                        .type(SecurityScheme.Type.HTTP)
                        .scheme("bearer")
                        .bearerFormat("JWT")))
                .addSecurityItem(new SecurityRequirement().addList(BEARER));
    }
}
