package com.ecommerce.authservice.service;

import com.ecommerce.authservice.entity.Role;
import com.ecommerce.authservice.entity.RoleName;
import com.ecommerce.authservice.entity.User;
import com.ecommerce.authservice.mapper.RoleMapper;
import com.ecommerce.authservice.repository.RoleRepository;
import com.ecommerce.authservice.repository.UserRepository;
import com.ecommerce.commonlib.exception.BusinessException;
import com.ecommerce.commonlib.keycloak.KeycloakAuthClient;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Service
public class RoleServiceImpl implements RoleService {

    private final RoleRepository roleRepository;
    private final UserRepository userRepository;
    private final KeycloakAuthClient keycloakAuthClient;

    @Autowired
    public RoleServiceImpl(RoleRepository roleRepository,
                           UserRepository userRepository,
                           KeycloakAuthClient keycloakAuthClient) {
        this.roleRepository = roleRepository;
        this.userRepository = userRepository;
        this.keycloakAuthClient = keycloakAuthClient;
    }

    @Override
    @Transactional(readOnly = true)
    public Optional<Role> findByName(RoleName name) {
        return Optional.ofNullable(roleRepository.findByName(name)
                .orElseThrow(() -> BusinessException.notFound("auth.role.not.found.with.name", name)));
    }

    @Transactional
    @Override
    public boolean assignRole(Long userId, String roleName) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> BusinessException.notFound("auth.user.not.found.with.id", userId));

        RoleName mapped = RoleMapper.toRoleName(roleName);
        Role role = roleRepository.findByName(mapped)
                .orElseThrow(() -> BusinessException.notFound("auth.role.not.found.in.system", roleName));

        if (user.getRoles().contains(role)) {
            return false;
        }

        user.getRoles().add(role);
        userRepository.save(user);
        if (keycloakAuthClient != null && StringUtils.hasText(user.getKeycloakUserId())) {
            keycloakAuthClient.assignRealmRoles(user.getKeycloakUserId(), List.of(mapped.name()));
        }
        return true;
    }

    @Transactional
    @Override
    public boolean revokeRole(Long id, String roleName) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("auth.user.not.found"));

        RoleName mapped = RoleMapper.toRoleName(roleName);
        if (user.getRoles().removeIf(role -> role.getName().equals(mapped))) {
            userRepository.save(user);
            if (keycloakAuthClient != null && StringUtils.hasText(user.getKeycloakUserId())) {
                keycloakAuthClient.revokeRealmRoles(user.getKeycloakUserId(), List.of(mapped.name()));
            }
            return true;
        }
        return false;
    }

    @Override
    @Transactional(readOnly = true)
    public List<String> getUserRoles(Long id) {
        User user = userRepository.findById(id)
                .orElseThrow(() -> BusinessException.notFound("auth.user.not.found"));

        List<String> roleNames = new ArrayList<>();
        user.getRoles().forEach(userRole -> roleNames.add(userRole.getName().toString()));
        return roleNames;
    }
}
