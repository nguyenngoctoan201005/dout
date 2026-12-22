package com.ecommerce.authservice.mapper;

import com.ecommerce.authservice.dto.request.RegisterRequest;
import com.ecommerce.authservice.dto.response.UserResponse;
import com.ecommerce.authservice.entity.User;
import org.springframework.stereotype.Component;

@Component
public class UserMapper {

    public UserResponse toResponse(User user) {
        return UserResponse.builder()
                .id(user.getId())
                .fullname(user.getFullName())
                .username(user.getUsername())
                .email(user.getEmail())
                .gender(user.getGender())
                .phone(user.getPhone())
                .avatar(user.getAvatar())
                .build();
    }

    public User toEntity(RegisterRequest request) {
        User user = new User();
        mergeToEntity(request, user);
        return user;
    }

    public void mergeToEntity(RegisterRequest source, User target) {
        if (source == null || target == null) return;
        if (source.getFullName() != null) target.setFullName(source.getFullName());
        if (source.getUsername() != null) target.setUsername(source.getUsername());
        if (source.getEmail() != null) target.setEmail(source.getEmail());
        if (source.getGender() != null) target.setGender(source.getGender());
        if (source.getPhone() != null) target.setPhone(source.getPhone());
        if (source.getAvatar() != null) target.setAvatar(source.getAvatar());
    }
}
