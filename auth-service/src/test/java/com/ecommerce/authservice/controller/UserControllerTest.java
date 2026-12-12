package com.ecommerce.authservice.controller;

import com.ecommerce.authservice.dto.request.UpdateUserRequest;
import com.ecommerce.authservice.dto.response.UserResponse;
import com.ecommerce.authservice.entity.User;
import com.ecommerce.authservice.mapper.UserMapper;
import com.ecommerce.authservice.service.UserService;
import com.ecommerce.commonlib.exception.BusinessException;
import com.ecommerce.commonlib.viewmodel.ApiResponse;
import com.ecommerce.commonlib.viewmodel.PageResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.modelmapper.ModelMapper;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.TestingAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.oauth2.jwt.Jwt;

import java.time.Instant;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserControllerTest {

    @Mock
    private UserService userService;

    private UserMapper userMapper;
    private UserController userController;

    @BeforeEach
    void setUp() {
        userMapper = new UserMapper(new ModelMapper());
        userController = new UserController(userService, userMapper);
    }

    private static Jwt jwt(String sub, String username) {
        return new Jwt("tok", Instant.now(), Instant.now().plusSeconds(60),
                Map.of("alg", "RS256"), Map.of("sub", sub, "preferred_username", username));
    }

    private static Authentication auth(String... authorities) {
        return new TestingAuthenticationToken("principal", "cred", authorities);
    }

    @Test
    void updateShouldAllowOwner() {
        User owner = User.builder().id(1L).username("alice").keycloakUserId("sub-1").build();
        when(userService.findById(1L)).thenReturn(owner);
        when(userService.update(anyLong(), any(UpdateUserRequest.class)))
                .thenReturn(UserResponse.builder().id(1L).username("alice").build());

        ApiResponse<UserResponse> response = userController.update(
                1L, new UpdateUserRequest(), jwt("sub-1", "alice"), auth("USER"));

        assertTrue(response.success());
        assertEquals("User updated successfully", response.message());
        verify(userService).update(eq(1L), any(UpdateUserRequest.class));
    }

    @Test
    void updateShouldBlockIdorForDifferentUser() {
        User victim = User.builder().id(2L).username("victim").keycloakUserId("sub-victim").build();
        when(userService.findById(2L)).thenReturn(victim);

        BusinessException ex = assertThrows(BusinessException.class, () ->
                userController.update(2L, new UpdateUserRequest(), jwt("sub-attacker", "attacker"), auth("USER")));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
        verify(userService, never()).update(anyLong(), any());
    }

    @Test
    void deleteShouldBlockNonAdminDeletingAnotherUser() {
        User admin = User.builder().id(99L).username("adminuser").keycloakUserId("sub-admin").build();
        when(userService.findById(99L)).thenReturn(admin);

        BusinessException ex = assertThrows(BusinessException.class, () ->
                userController.delete(99L, jwt("sub-user", "testuser"), auth("USER")));

        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
        verify(userService, never()).delete(anyLong());
    }

    @Test
    void deleteShouldAllowAdminDeletingAnyUser() {
        User target = User.builder().id(1L).username("alice").keycloakUserId("sub-1").build();
        when(userService.findById(1L)).thenReturn(target);
        when(userService.delete(1L)).thenReturn("User with id 1 deleted successfully.");

        ApiResponse<Void> response = userController.delete(1L, jwt("sub-admin", "adminuser"), auth("ADMIN"));

        assertTrue(response.success());
        assertEquals("User 1 deleted successfully", response.message());
    }

    @Test
    void getUserByUsernameShouldAllowSelf() {
        User user = User.builder().id(1L).username("testuser").keycloakUserId("sub-1").build();
        when(userService.findByUsername("testuser")).thenReturn(user);

        ApiResponse<UserResponse> response = userController.getUserByUsername(
                "testuser", jwt("sub-1", "testuser"), auth("USER"));

        assertTrue(response.success());
        assertEquals("testuser", response.data().getUsername());
    }

    @Test
    void getUserByIdShouldBlockOtherUser() {
        User target = User.builder().id(2L).username("bob").keycloakUserId("sub-2").build();
        when(userService.findById(2L)).thenReturn(target);

        BusinessException ex = assertThrows(BusinessException.class, () ->
                userController.getUserById(2L, jwt("sub-1", "alice"), auth("USER")));
        assertEquals(HttpStatus.FORBIDDEN, ex.getStatus());
    }

    @Test
    void getAllUsersShouldReturnPageResponse() {
        UserResponse userResponse = UserResponse.builder().id(1L).username("testuser").build();
        PageResponse<UserResponse> page = PageResponse.of(List.of(userResponse), 0, 10, 1L);

        when(userService.findAllUsers(0, 10, "id", "ASC")).thenReturn(page);

        ApiResponse<PageResponse<UserResponse>> response = userController.getAllUsers(0, 10, "id", "ASC");

        assertTrue(response.success());
        assertEquals(1, response.data().content().size());
    }
}
