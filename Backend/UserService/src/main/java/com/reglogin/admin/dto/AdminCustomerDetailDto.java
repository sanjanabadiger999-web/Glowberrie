package com.reglogin.admin.dto;

import java.util.List;

/** Customer profile plus their real order history, for the admin detail panel. */
public record AdminCustomerDetailDto(
        AdminCustomerDto customer,
        List<AdminOrderDto> orders) {
}
