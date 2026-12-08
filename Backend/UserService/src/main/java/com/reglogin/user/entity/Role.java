package com.reglogin.user.entity;

/**
 * User roles supported by the users.role ENUM column.
 * Public registration always assigns CUSTOMER; ADMIN is never
 * assignable through the public registration API.
 */
public enum Role {
    ADMIN,
    CUSTOMER
}