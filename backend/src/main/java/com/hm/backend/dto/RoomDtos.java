package com.hm.backend.dto;

import java.math.BigDecimal;
import java.util.List;

public final class RoomDtos {

    private RoomDtos() {
    }

    public record RoomSearchRequest(
        String checkInDate,
        String checkOutDate,
        Integer adults,
        Integer children,
        String roomType
    ) {
    }

    public record RoomResponse(
        String roomNumber,
        String roomType,
        String bedType,
        BigDecimal pricePerNight,
        String roomStatus,
        boolean bookable,
        Integer maxAdults,
        Integer maxChildren,
        Integer sizeSqFt,
        String description,
        List<String> amenities,
        boolean available
    ) {
    }

    public record RoomSaveRequest(
        String roomNumber,
        String roomType,
        String bedType,
        BigDecimal pricePerNight,
        String roomStatus,
        Boolean bookable,
        Integer maxAdults,
        Integer maxChildren,
        Integer sizeSqFt,
        String description
    ) {
    }
}
