package com.ecommerce.authservice.service;

import com.ecommerce.authservice.dto.request.RegisterRequest;
import com.ecommerce.authservice.dto.request.UpdateUserRequest;
import com.ecommerce.authservice.dto.response.UserResponse;
import com.ecommerce.authservice.entity.User;
import com.ecommerce.authservice.mapper.UserMapper;
import com.ecommerce.authservice.repository.UserRepository;
import com.ecommerce.commonlib.constants.PageableConstant;
import com.ecommerce.commonlib.exception.BusinessException;
import com.ecommerce.commonlib.keycloak.KeycloakAuthClient;
import com.ecommerce.commonlib.viewmodel.PageResponse;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.modelmapper.ModelMapper;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class UserServiceImplTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private RoleService roleService;

    @Mock
    private KeycloakAuthClient keycloakAuthClient;

    private UserMapper userMapper;
    private UserServiceImpl userService;

    @BeforeEach
    void setUp() {
        userMapper = new UserMapper(new ModelMapper());
        userService = new UserServiceImpl(userRepository, userMapper, roleService, keycloakAuthClient);
    }

    @Test
    void updateShouldSyncToKeycloak() {
        UpdateUserRequest request = new UpdateUserRequest();
        request.setFullName("Updated Name");

        User existingUser = User.builder().id(1L).username("testuser").email("a@b.com").keycloakUserId("kc-1").build();
        when(userRepository.findById(1L)).thenReturn(Optional.of(existingUser));
        when(userRepository.save(any(User.class))).thenReturn(existingUser);

        UserResponse result = userService.update(1L, request);

        assertEquals("testuser", result.getUsername());
        verify(userRepository).save(existingUser);
        verify(keycloakAuthClient).updateUser("kc-1", "a@b.com", "Updated Name");
    }

    @Test
    void deleteShouldThrowNotFoundWhenMissing() {
        when(userRepository.findById(999L)).thenReturn(Optional.empty());

        BusinessException ex = assertThrows(BusinessException.class, () -> userService.delete(999L));
        assertEquals(HttpStatus.NOT_FOUND, ex.getStatus());
    }

    @Test
    void deleteShouldRemoveFromDbAndKeycloak() {
        User existing = User.builder().id(1L).username("alice").keycloakUserId("kc-1").build();
        when(userRepository.findById(1L)).thenReturn(Optional.of(existing));

        userService.delete(1L);

        verify(userRepository).delete(existing);
        verify(keycloakAuthClient).deleteUser("kc-1");
    }

    @Test
    void findAllUsersShouldClampSizeAndWhitelistSort() {
        User user = User.builder().id(1L).username("alice").build();
        when(userRepository.findAll(any(PageRequest.class))).thenReturn(new PageImpl<>(List.of(user)));

        PageResponse<UserResponse> result = userService.findAllUsers(0, 500, "invalidField", "ASC");

        assertEquals(1, result.content().size());
        verify(userRepository).findAll(argThat((PageRequest pr) ->
                pr.getPageSize() == PageableConstant.MAX_PAGE_SIZE && pr.getSort().getOrderFor("id") != null));
    }

    @Test
    void registerShouldSkipPhoneUniquenessCheckWhenPhoneIsNull() {
        RegisterRequest request = new RegisterRequest();
        request.setUsername("newuser");
        request.setEmail("new@test.com");
        request.setPassword("Password1!");
        request.setFullName("New User");
        request.setGender("OTHER");
        request.setPhone(null);

        when(userRepository.existsByUsername("newuser")).thenReturn(false);
        when(userRepository.existsByEmail("new@test.com")).thenReturn(false);
        when(keycloakAuthClient.createUser(any(), any(), any(), any(), any())).thenReturn("kc-new");
        when(roleService.findByName(any())).thenReturn(Optional.empty());

        assertThrows(BusinessException.class, () -> userService.register(request));

        verify(userRepository, never()).existsByPhone(any());
        verify(keycloakAuthClient).deleteUser("kc-new");
    }
}
