package com.ecommerce.authservice.service;

import com.ecommerce.authservice.dto.request.ChangePasswordRequest;
import com.ecommerce.authservice.dto.request.RegisterRequest;
import com.ecommerce.authservice.dto.request.UpdateUserRequest;
import com.ecommerce.authservice.dto.response.UserResponse;
import com.ecommerce.authservice.entity.User;
import com.ecommerce.authservice.mapper.RoleMapper;
import com.ecommerce.authservice.mapper.UserMapper;
import com.ecommerce.authservice.repository.UserRepository;
import com.ecommerce.commonlib.constants.PageableConstant;
import com.ecommerce.commonlib.exception.BusinessException;
import com.ecommerce.commonlib.exception.ErrorCode;
import com.ecommerce.commonlib.keycloak.KeycloakAuthClient;
import com.ecommerce.commonlib.logging.LogPerformance;
import com.ecommerce.commonlib.viewmodel.PageResponse;
import lombok.RequiredArgsConstructor;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.dao.DataAccessException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class UserServiceImpl implements UserService {

    private static final Logger log = LoggerFactory.getLogger(UserServiceImpl.class);
    private static final Set<String> ALLOWED_SORT_FIELDS = Set.of("id", "username", "email", "fullName");

    private final UserRepository userRepository;
    private final UserMapper userMapper;
    private final RoleService roleService;
    private final KeycloakAuthClient keycloakAuthClient;

    @Override
    @Transactional
    @LogPerformance(title = "register user")
    public User register(RegisterRequest request) {
        if (existsByUsername(request.getUsername())) {
            throw BusinessException.of(ErrorCode.AUTH_USERNAME_EXISTS, request.getUsername());
        }
        if (existsByEmail(request.getEmail())) {
            throw BusinessException.of(ErrorCode.AUTH_EMAIL_EXISTS, request.getEmail());
        }
        if (StringUtils.hasText(request.getPhone()) && existsByPhoneNumber(request.getPhone())) {
            throw BusinessException.of(ErrorCode.AUTH_PHONE_EXISTS, request.getPhone());
        }

        List<String> requestedRoles = List.of("USER");
        String keycloakUserId = keycloakAuthClient.createUser(
                request.getUsername(),
                request.getEmail(),
                request.getFullName(),
                request.getPassword(),
                requestedRoles
        );

        try {
            User user = userMapper.toEntity(request);
            user.setKeycloakUserId(keycloakUserId);
            user.setRoles(requestedRoles.stream()
                    .map(RoleMapper::toRoleName)
                    .map(roleName -> roleService.findByName(roleName)
                            .orElseThrow(() -> BusinessException.ofKey(
                                    ErrorCode.AUTH_ROLE_NOT_FOUND, "auth.role.not.found.in.database", roleName)))
                    .collect(Collectors.toSet()));

            return userRepository.save(user);
        } catch (RuntimeException ex) {
            try {
                keycloakAuthClient.deleteUser(keycloakUserId);
            } catch (RuntimeException cleanupEx) {
                log.error("Failed to rollback Keycloak user {} after local persistence failure", keycloakUserId, cleanupEx);
            }
            throw ex;
        }
    }

    @Transactional
    @Override
    public UserResponse update(Long id, UpdateUserRequest request) {
        User existingUser = userRepository.findById(id)
                .orElseThrow(() -> BusinessException.ofKey(ErrorCode.AUTH_USER_NOT_FOUND, "auth.user.not.found.for.update", id));

        if (request.getFullName() != null) existingUser.setFullName(request.getFullName());
        if (request.getEmail() != null) existingUser.setEmail(request.getEmail());
        if (request.getGender() != null) existingUser.setGender(request.getGender());
        if (request.getPhone() != null) existingUser.setPhone(request.getPhone());
        if (request.getAvatar() != null) existingUser.setAvatar(request.getAvatar());

        User saved = userRepository.save(existingUser);
        if (keycloakAuthClient != null && StringUtils.hasText(saved.getKeycloakUserId())
                && (request.getEmail() != null || request.getFullName() != null)) {
            keycloakAuthClient.updateUser(saved.getKeycloakUserId(), saved.getEmail(), saved.getFullName());
        }
        return userMapper.toResponse(saved);
    }

    @Transactional
    @Override
    public String changePassword(ChangePasswordRequest request) {
        throw BusinessException.of(ErrorCode.AUTH_PASSWORD_MANAGED_BY_KEYCLOAK);
    }

    @Transactional
    @Override
    public String delete(Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> BusinessException.ofKey(ErrorCode.AUTH_USER_NOT_FOUND, "auth.user.not.found.for.user.id", id));

        try {
            userRepository.delete(user);
            userRepository.flush();
        } catch (DataAccessException e) {
            throw BusinessException.internalServerError("error.internal.server", e);
        }

        if (keycloakAuthClient != null && StringUtils.hasText(user.getKeycloakUserId())) {
            keycloakAuthClient.deleteUser(user.getKeycloakUserId());
        }
        return "User with id " + id + " deleted successfully.";
    }

    @Override
    @Transactional(readOnly = true)
    public User findById(Long userId) {
        return userRepository.findById(userId)
                .orElseThrow(() -> BusinessException.ofKey(ErrorCode.AUTH_USER_NOT_FOUND, "auth.user.not.found.with.user.id", userId));
    }

    @Override
    @Transactional(readOnly = true)
    public User findByUsername(String userName) {
        return userRepository.findByUsername(userName)
                .orElseThrow(() -> BusinessException.ofKey(ErrorCode.AUTH_USER_NOT_FOUND, "auth.user.not.found.with.username", userName));
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<User> findByKeycloakUserId(String keycloakUserId) {
        if (!StringUtils.hasText(keycloakUserId)) {
            return Optional.empty();
        }
        return userRepository.findByKeycloakUserId(keycloakUserId);
    }

    @Override
    @Transactional(readOnly = true)
    @LogPerformance(title = "list users")
    public PageResponse<UserResponse> findAllUsers(int page, int size, String sortBy, String sortOrder) {
        if (page < 0) {
            throw BusinessException.badRequest("error.bad.request");
        }
        int clampedSize = Math.max(1, Math.min(size, PageableConstant.MAX_PAGE_SIZE));
        String safeSortBy = ALLOWED_SORT_FIELDS.contains(sortBy) ? sortBy : "id";
        Sort.Direction direction;
        try {
            direction = Sort.Direction.fromString(sortOrder == null ? "ASC" : sortOrder);
        } catch (IllegalArgumentException ex) {
            throw BusinessException.badRequest("error.bad.request");
        }

        PageRequest pageRequest = PageRequest.of(page, clampedSize, Sort.by(direction, safeSortBy));
        Page<User> usersPage = userRepository.findAll(pageRequest);
        return PageResponse.of(
                usersPage.getContent().stream().map(userMapper::toResponse).toList(),
                usersPage.getNumber(),
                usersPage.getSize(),
                usersPage.getTotalElements()
        );
    }

    public boolean existsByUsername(String username) {
        return userRepository.existsByUsername(username);
    }

    public boolean existsByEmail(String email) {
        return userRepository.existsByEmail(email);
    }

    public boolean existsByPhoneNumber(String phone) {
        return userRepository.existsByPhone(phone);
    }
}
