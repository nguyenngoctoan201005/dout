package com.ecommerce.authservice.controller;

import com.ecommerce.authservice.dto.request.ChangePasswordRequest;
import com.ecommerce.authservice.dto.request.UpdateUserRequest;
import com.ecommerce.authservice.dto.response.UserResponse;
import com.ecommerce.authservice.entity.User;
import com.ecommerce.authservice.mapper.UserMapper;
import com.ecommerce.authservice.service.UserService;
import com.ecommerce.commonlib.constants.ApiPaths;
import com.ecommerce.commonlib.exception.BusinessException;
import com.ecommerce.commonlib.exception.ErrorCode;
import com.ecommerce.commonlib.viewmodel.ApiResponse;
import com.ecommerce.commonlib.viewmodel.PageResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping(ApiPaths.USERS)
@RequiredArgsConstructor
public class UserController {

    private final UserService userService;
    private final UserMapper userMapper;

    @PutMapping("/{id}")
    @PreAuthorize("isAuthenticated() and (hasAuthority('USER') or hasAuthority('ADMIN'))")
    public ApiResponse<UserResponse> update(@PathVariable Long id,
                                            @Valid @RequestBody UpdateUserRequest request,
                                            @AuthenticationPrincipal Jwt jwt,
                                            Authentication authentication) {
        enforceSelfOrAdmin(userService.findById(id), jwt, authentication);
        return ApiResponse.ok(userService.update(id, request), "User updated successfully");
    }

    @PutMapping("/me/password")
    @PreAuthorize("isAuthenticated()")
    public ApiResponse<Void> changePassword(@Valid @RequestBody ChangePasswordRequest request) {
        userService.changePassword(request);
        return ApiResponse.message("Password change request processed");
    }

    @DeleteMapping("/{id}")
    @PreAuthorize("isAuthenticated() and (hasAuthority('USER') or hasAuthority('ADMIN'))")
    public ApiResponse<Void> delete(@PathVariable Long id,
                                    @AuthenticationPrincipal Jwt jwt,
                                    Authentication authentication) {
        enforceSelfOrAdmin(userService.findById(id), jwt, authentication);
        userService.delete(id);
        return ApiResponse.message("User " + id + " deleted successfully");
    }

    @GetMapping
    @PreAuthorize("isAuthenticated() and (hasAuthority('USER') or hasAuthority('ADMIN'))")
    public ApiResponse<UserResponse> getUserByUsername(@RequestParam String username,
                                                       @AuthenticationPrincipal Jwt jwt,
                                                       Authentication authentication) {
        User target = userService.findByUsername(username);
        enforceSelfOrAdmin(target, jwt, authentication);
        return ApiResponse.ok(userMapper.toResponse(target));
    }

    @GetMapping("/{id}")
    @PreAuthorize("isAuthenticated() and (hasAuthority('USER') or hasAuthority('ADMIN'))")
    public ApiResponse<UserResponse> getUserById(@PathVariable Long id,
                                                 @AuthenticationPrincipal Jwt jwt,
                                                 Authentication authentication) {
        User target = userService.findById(id);
        enforceSelfOrAdmin(target, jwt, authentication);
        return ApiResponse.ok(userMapper.toResponse(target));
    }

    @GetMapping("/all")
    @PreAuthorize("hasAuthority('ADMIN')")
    public ApiResponse<PageResponse<UserResponse>> getAllUsers(@RequestParam(defaultValue = "0") int page,
                                                               @RequestParam(defaultValue = "10") int size,
                                                               @RequestParam(defaultValue = "id") String sortBy,
                                                               @RequestParam(defaultValue = "ASC") String sortOrder) {
        return ApiResponse.ok(userService.findAllUsers(page, size, sortBy, sortOrder));
    }

    @GetMapping("/me")
    public ApiResponse<UserResponse> getCurrentUser(@AuthenticationPrincipal Jwt jwt) {
        if (jwt == null) {
            throw BusinessException.of(ErrorCode.AUTH_TOKEN_INVALID);
        }
        String subject = jwt.getSubject();
        String username = jwt.getClaimAsString("preferred_username");
        if (!StringUtils.hasText(subject) && !StringUtils.hasText(username)) {
            throw BusinessException.of(ErrorCode.AUTH_TOKEN_INVALID);
        }
        return userService.findByKeycloakUserId(subject)
                .map(user -> ApiResponse.ok(userMapper.toResponse(user)))
                .orElseGet(() -> {
                    if (StringUtils.hasText(username)) {
                        try {
                            return ApiResponse.ok(userMapper.toResponse(userService.findByUsername(username)));
                        } catch (BusinessException ignored) {
                            // fall through to synthetic profile for Keycloak-only seeded accounts
                        }
                    }
                    return ApiResponse.ok(UserResponse.builder()
                            .username(username)
                            .fullname(jwt.getClaimAsString("name"))
                            .email(jwt.getClaimAsString("email"))
                            .build());
                });
    }

    private static void enforceSelfOrAdmin(User target, Jwt jwt, Authentication authentication) {
        if (isAdmin(authentication)) {
            return;
        }
        if (jwt == null) {
            throw BusinessException.of(ErrorCode.ACCESS_DENIED);
        }
        String subject = jwt.getSubject();
        if (StringUtils.hasText(target.getKeycloakUserId()) && StringUtils.hasText(subject)) {
            if (target.getKeycloakUserId().equals(subject)) {
                return;
            }
            throw BusinessException.of(ErrorCode.ACCESS_DENIED);
        }
        String preferredUsername = jwt.getClaimAsString("preferred_username");
        if (StringUtils.hasText(preferredUsername) && preferredUsername.equals(target.getUsername())) {
            return;
        }
        throw BusinessException.of(ErrorCode.ACCESS_DENIED);
    }

    private static boolean isAdmin(Authentication authentication) {
        if (authentication == null || authentication.getAuthorities() == null) {
            return false;
        }
        return authentication.getAuthorities().stream()
                .anyMatch(a -> "ADMIN".equals(a.getAuthority()) || "ROLE_ADMIN".equals(a.getAuthority()));
    }
}
