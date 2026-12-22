export interface VietnamProvince {
  name: string;
  districts: string[];
}

/**
 * Full list of 63 provinces & centrally-governed cities of Vietnam
 * with their corresponding districts (Quận / Huyện / Thị xã / Thành phố).
 * Major cities appear first for faster checkout selection.
 */
export const VIETNAM_PROVINCES: VietnamProvince[] = [
  {
    name: "TP. Hồ Chí Minh",
    districts: [
      "TP. Thủ Đức", "Quận 1", "Quận 3", "Quận 4", "Quận 5", "Quận 6", "Quận 7", "Quận 8",
      "Quận 10", "Quận 11", "Quận 12", "Quận Bình Tân", "Quận Bình Thạnh", "Quận Gò Vấp",
      "Quận Phú Nhuận", "Quận Tân Bình", "Quận Tân Phú", "Huyện Bình Chánh", "Huyện Cần Giờ",
      "Huyện Củ Chi", "Huyện Hóc Môn", "Huyện Nhà Bè",
    ],
  },
  {
    name: "Hà Nội",
    districts: [
      "Quận Ba Đình", "Quận Bắc Từ Liêm", "Quận Cầu Giấy", "Quận Đống Đa", "Quận Hà Đông",
      "Quận Hai Bà Trưng", "Quận Hoàn Kiếm", "Quận Hoàng Mai", "Quận Long Biên", "Quận Nam Từ Liêm",
      "Quận Tây Hồ", "Quận Thanh Xuân", "Thị xã Sơn Tây", "Huyện Ba Vì", "Huyện Chương Mỹ",
      "Huyện Đan Phượng", "Huyện Đông Anh", "Huyện Gia Lâm", "Huyện Hoài Đức", "Huyện Mê Linh",
      "Huyện Mỹ Đức", "Huyện Phú Xuyên", "Huyện Phúc Thọ", "Huyện Quốc Oai", "Huyện Sóc Sơn",
      "Huyện Thạch Thất", "Huyện Thanh Oai", "Huyện Thanh Trì", "Huyện Thường Tín", "Huyện Ứng Hòa",
    ],
  },
  {
    name: "Đà Nẵng",
    districts: [
      "Quận Cẩm Lệ", "Quận Hải Châu", "Quận Liên Chiểu", "Quận Ngũ Hành Sơn",
      "Quận Sơn Trà", "Quận Thanh Khê", "Huyện Hòa Vang", "Huyện Hoàng Sa",
    ],
  },
  {
    name: "Hải Phòng",
    districts: [
      "Quận Đồ Sơn", "Quận Dương Kinh", "Quận Hải An", "Quận Hồng Bàng", "Quận Kiến An",
      "Quận Lê Chân", "Quận Ngô Quyền", "TP. Thủy Nguyên", "Quận An Dương", "Huyện An Lão",
      "Huyện Bạch Long Vĩ", "Huyện Cát Hải", "Huyện Kiến Thụy", "Huyện Tiên Lãng", "Huyện Vĩnh Bảo",
    ],
  },
  {
    name: "Cần Thơ",
    districts: [
      "Quận Bình Thủy", "Quận Cái Răng", "Quận Ninh Kiều", "Quận Ô Môn", "Quận Thốt Nốt",
      "Huyện Cờ Đỏ", "Huyện Phong Điền", "Huyện Thới Lai", "Huyện Vĩnh Thạnh",
    ],
  },
  {
    name: "An Giang",
    districts: [
      "TP. Long Xuyên", "TP. Châu Đốc", "Thị xã Tân Châu", "Thị xã Tịnh Biên", "Huyện An Phú",
      "Huyện Châu Phú", "Huyện Châu Thành", "Huyện Chợ Mới", "Huyện Phú Tân", "Huyện Thoại Sơn",
      "Huyện Tri Tôn",
    ],
  },
  {
    name: "Bà Rịa - Vũng Tàu",
    districts: [
      "TP. Vũng Tàu", "TP. Bà Rịa", "Thị xã Phú Mỹ", "Huyện Châu Đức", "Huyện Côn Đảo",
      "Huyện Đất Đỏ", "Huyện Long Điền", "Huyện Xuyên Mộc",
    ],
  },
  {
    name: "Bắc Giang",
    districts: [
      "TP. Bắc Giang", "Thị xã Việt Yên", "Thị xã Chũ", "Huyện Hiệp Hòa", "Huyện Lạng Giang",
      "Huyện Lục Nam", "Huyện Lục Ngạn", "Huyện Sơn Động", "Huyện Tân Yên", "Huyện Yên Thế",
    ],
  },
  {
    name: "Bắc Kạn",
    districts: [
      "TP. Bắc Kạn", "Huyện Ba Bể", "Huyện Bạch Thông", "Huyện Chợ Đồn", "Huyện Chợ Mới",
      "Huyện Na Rì", "Huyện Ngân Sơn", "Huyện Pác Nặm",
    ],
  },
  {
    name: "Bạc Liêu",
    districts: [
      "TP. Bạc Liêu", "Thị xã Giá Rai", "Huyện Đông Hải", "Huyện Hòa Bình", "Huyện Hồng Dân",
      "Huyện Phước Long", "Huyện Vĩnh Lợi",
    ],
  },
  {
    name: "Bắc Ninh",
    districts: [
      "TP. Bắc Ninh", "TP. Từ Sơn", "Thị xã Quế Võ", "Thị xã Thuận Thành", "Huyện Gia Bình",
      "Huyện Lương Tài", "Huyện Tiên Du", "Huyện Yên Phong",
    ],
  },
  {
    name: "Bến Tre",
    districts: [
      "TP. Bến Tre", "Huyện Ba Tri", "Huyện Bình Đại", "Huyện Châu Thành", "Huyện Chợ Lách",
      "Huyện Giồng Trôm", "Huyện Mỏ Cày Bắc", "Huyện Mỏ Cày Nam", "Huyện Thạnh Phú",
    ],
  },
  {
    name: "Bình Định",
    districts: [
      "TP. Quy Nhơn", "Thị xã An Nhơn", "Thị xã Hoài Nhơn", "Huyện An Lão", "Huyện Hoài Ân",
      "Huyện Phù Cát", "Huyện Phù Mỹ", "Huyện Tây Sơn", "Huyện Tuy Phước", "Huyện Vân Canh",
      "Huyện Vĩnh Thạnh",
    ],
  },
  {
    name: "Bình Dương",
    districts: [
      "TP. Thủ Dầu Một", "TP. Bến Cát", "TP. Dĩ An", "TP. Tân Uyên", "TP. Thuận An",
      "Huyện Bắc Tân Uyên", "Huyện Bàu Bàng", "Huyện Dầu Tiếng", "Huyện Phú Giáo",
    ],
  },
  {
    name: "Bình Phước",
    districts: [
      "TP. Đồng Xoài", "Thị xã Bình Long", "Thị xã Chơn Thành", "Thị xã Phước Long",
      "Huyện Bù Đăng", "Huyện Bù Đốp", "Huyện Bù Gia Mập", "Huyện Đồng Phú", "Huyện Hớn Quản",
      "Huyện Lộc Ninh", "Huyện Phú Riềng",
    ],
  },
  {
    name: "Bình Thuận",
    districts: [
      "TP. Phan Thiết", "Thị xã La Gi", "Huyện Bắc Bình", "Huyện Đức Linh", "Huyện Hàm Tân",
      "Huyện Hàm Thuận Bắc", "Huyện Hàm Thuận Nam", "Huyện Phú Quý", "Huyện Tánh Linh",
      "Huyện Tuy Phong",
    ],
  },
  {
    name: "Cà Mau",
    districts: [
      "TP. Cà Mau", "Huyện Cái Nước", "Huyện Đầm Dơi", "Huyện Năm Căn", "Huyện Ngọc Hiển",
      "Huyện Phú Tân", "Huyện Thới Bình", "Huyện Trần Văn Thời", "Huyện U Minh",
    ],
  },
  {
    name: "Cao Bằng",
    districts: [
      "TP. Cao Bằng", "Huyện Bảo Lạc", "Huyện Bảo Lâm", "Huyện Hạ Lang", "Huyện Hà Quảng",
      "Huyện Hòa An", "Huyện Nguyên Bình", "Huyện Quảng Hòa", "Huyện Thạch An", "Huyện Trùng Khánh",
    ],
  },
  {
    name: "Đắk Lắk",
    districts: [
      "TP. Buôn Ma Thuột", "Thị xã Buôn Hồ", "Huyện Buôn Đôn", "Huyện Cư Kuin", "Huyện Cư M'gar",
      "Huyện Ea H'leo", "Huyện Ea Kar", "Huyện Ea Súp", "Huyện Krông Ana", "Huyện Krông Bông",
      "Huyện Krông Búk", "Huyện Krông Năng", "Huyện Krông Pắc", "Huyện Lắk", "Huyện M'Đrắk",
    ],
  },
  {
    name: "Đắk Nông",
    districts: [
      "TP. Gia Nghĩa", "Huyện Cư Jút", "Huyện Đắk Glong", "Huyện Đắk Mil", "Huyện Đắk R'Lấp",
      "Huyện Đắk Song", "Huyện Krông Nô", "Huyện Tuy Đức",
    ],
  },
  {
    name: "Điện Biên",
    districts: [
      "TP. Điện Biên Phủ", "Thị xã Mường Lay", "Huyện Điện Biên", "Huyện Điện Biên Đông",
      "Huyện Mường Ảng", "Huyện Mường Chà", "Huyện Mường Nhé", "Huyện Nậm Pồ", "Huyện Tủa Chùa",
      "Huyện Tuần Giáo",
    ],
  },
  {
    name: "Đồng Nai",
    districts: [
      "TP. Biên Hòa", "TP. Long Khánh", "Huyện Cẩm Mỹ", "Huyện Định Quán", "Huyện Long Thành",
      "Huyện Nhơn Trạch", "Huyện Tân Phú", "Huyện Thống Nhất", "Huyện Trảng Bom",
      "Huyện Vĩnh Cửu", "Huyện Xuân Lộc",
    ],
  },
  {
    name: "Đồng Tháp",
    districts: [
      "TP. Cao Lãnh", "TP. Hồng Ngự", "TP. Sa Đéc", "Huyện Cao Lãnh", "Huyện Châu Thành",
      "Huyện Hồng Ngự", "Huyện Lai Vung", "Huyện Lấp Vò", "Huyện Tam Nông", "Huyện Tân Hồng",
      "Huyện Thanh Bình", "Huyện Tháp Mười",
    ],
  },
  {
    name: "Gia Lai",
    districts: [
      "TP. Pleiku", "Thị xã An Khê", "Thị xã Ayun Pa", "Huyện Chư Păh", "Huyện Chư Prông",
      "Huyện Chư Pưh", "Huyện Chư Sê", "Huyện Đak Đoa", "Huyện Đak Pơ", "Huyện Đức Cơ",
      "Huyện Ia Grai", "Huyện Ia Pa", "Huyện Kbang", "Huyện Kông Chro", "Huyện Krông Pa",
      "Huyện Mang Yang", "Huyện Phú Thiện",
    ],
  },
  {
    name: "Hà Giang",
    districts: [
      "TP. Hà Giang", "Huyện Bắc Mê", "Huyện Bắc Quang", "Huyện Đồng Văn", "Huyện Hoàng Su Phì",
      "Huyện Mèo Vạc", "Huyện Quản Bạ", "Huyện Quang Bình", "Huyện Vị Xuyên", "Huyện Xín Mần",
      "Huyện Yên Minh",
    ],
  },
  {
    name: "Hà Nam",
    districts: [
      "TP. Phủ Lý", "Thị xã Duy Tiên", "Thị xã Kim Bảng", "Huyện Bình Lục", "Huyện Lý Nhân",
      "Huyện Thanh Liêm",
    ],
  },
  {
    name: "Hà Tĩnh",
    districts: [
      "TP. Hà Tĩnh", "Thị xã Hồng Lĩnh", "Thị xã Kỳ Anh", "Huyện Cẩm Xuyên", "Huyện Can Lộc",
      "Huyện Đức Thọ", "Huyện Hương Khê", "Huyện Hương Sơn", "Huyện Kỳ Anh", "Huyện Nghi Xuân",
      "Huyện Thạch Hà", "Huyện Vũ Quang",
    ],
  },
  {
    name: "Hải Dương",
    districts: [
      "TP. Hải Dương", "TP. Chí Linh", "Thị xã Kinh Môn", "Huyện Bình Giang", "Huyện Cẩm Giàng",
      "Huyện Gia Lộc", "Huyện Kim Thành", "Huyện Nam Sách", "Huyện Ninh Giang", "Huyện Thanh Hà",
      "Huyện Thanh Miện", "Huyện Tứ Kỳ",
    ],
  },
  {
    name: "Hậu Giang",
    districts: [
      "TP. Vị Thanh", "TP. Ngã Bảy", "Thị xã Long Mỹ", "Huyện Châu Thành", "Huyện Châu Thành A",
      "Huyện Long Mỹ", "Huyện Phụng Hiệp", "Huyện Vị Thủy",
    ],
  },
  {
    name: "Hòa Bình",
    districts: [
      "TP. Hòa Bình", "Huyện Cao Phong", "Huyện Đà Bắc", "Huyện Kim Bôi", "Huyện Lạc Sơn",
      "Huyện Lạc Thủy", "Huyện Lương Sơn", "Huyện Mai Châu", "Huyện Tân Lạc", "Huyện Yên Thủy",
    ],
  },
  {
    name: "Hưng Yên",
    districts: [
      "TP. Hưng Yên", "Thị xã Mỹ Hào", "Huyện Ân Thi", "Huyện Khoái Châu", "Huyện Kim Động",
      "Huyện Phù Cừ", "Huyện Tiên Lữ", "Huyện Văn Giang", "Huyện Văn Lâm", "Huyện Yên Mỹ",
    ],
  },
  {
    name: "Khánh Hòa",
    districts: [
      "TP. Nha Trang", "TP. Cam Ranh", "Thị xã Ninh Hòa", "Huyện Cam Lâm", "Huyện Diên Khánh",
      "Huyện Khánh Sơn", "Huyện Khánh Vĩnh", "Huyện Trường Sa", "Huyện Vạn Ninh",
    ],
  },
  {
    name: "Kiên Giang",
    districts: [
      "TP. Rạch Giá", "TP. Hà Tiên", "TP. Phú Quốc", "Huyện An Biên", "Huyện An Minh",
      "Huyện Châu Thành", "Huyện Giang Thành", "Huyện Giồng Riềng", "Huyện Gò Quao",
      "Huyện Hòn Đất", "Huyện Kiên Hải", "Huyện Kiên Lương", "Huyện Tân Hiệp",
      "Huyện U Minh Thượng", "Huyện Vĩnh Thuận",
    ],
  },
  {
    name: "Kon Tum",
    districts: [
      "TP. Kon Tum", "Huyện Đăk Glei", "Huyện Đăk Hà", "Huyện Đăk Tô", "Huyện Ia H'Drai",
      "Huyện Kon Plông", "Huyện Kon Rẫy", "Huyện Ngọc Hồi", "Huyện Sa Thầy", "Huyện Tu Mơ Rông",
    ],
  },
  {
    name: "Lai Châu",
    districts: [
      "TP. Lai Châu", "Huyện Mường Tè", "Huyện Nậm Nhùn", "Huyện Phong Thổ", "Huyện Sìn Hồ",
      "Huyện Tam Đường", "Huyện Tân Uyên", "Huyện Than Uyên",
    ],
  },
  {
    name: "Lâm Đồng",
    districts: [
      "TP. Đà Lạt", "TP. Bảo Lộc", "Huyện Bảo Lâm", "Huyện Di Linh", "Huyện Đam Rông",
      "Huyện Đạ Huoai", "Huyện Đơn Dương", "Huyện Đức Trọng", "Huyện Lạc Dương", "Huyện Lâm Hà",
    ],
  },
  {
    name: "Lạng Sơn",
    districts: [
      "TP. Lạng Sơn", "Huyện Bắc Sơn", "Huyện Bình Gia", "Huyện Cao Lộc", "Huyện Chi Lăng",
      "Huyện Đình Lập", "Huyện Hữu Lũng", "Huyện Lộc Bình", "Huyện Tràng Định", "Huyện Văn Lãng",
      "Huyện Văn Quan",
    ],
  },
  {
    name: "Lào Cai",
    districts: [
      "TP. Lào Cai", "Thị xã Sa Pa", "Huyện Bắc Hà", "Huyện Bảo Thắng", "Huyện Bảo Yên",
      "Huyện Bát Xát", "Huyện Mường Khương", "Huyện Si Ma Cai", "Huyện Văn Bàn",
    ],
  },
  {
    name: "Long An",
    districts: [
      "TP. Tân An", "Thị xã Kiến Tường", "Huyện Bến Lức", "Huyện Cần Đước", "Huyện Cần Giuộc",
      "Huyện Châu Thành", "Huyện Đức Hòa", "Huyện Đức Huệ", "Huyện Mộc Hóa", "Huyện Tân Hưng",
      "Huyện Tân Thạnh", "Huyện Tân Trụ", "Huyện Thạnh Hóa", "Huyện Thủ Thừa", "Huyện Vĩnh Hưng",
    ],
  },
  {
    name: "Nam Định",
    districts: [
      "TP. Nam Định", "Huyện Giao Thủy", "Huyện Hải Hậu", "Huyện Nam Trực", "Huyện Nghĩa Hưng",
      "Huyện Trực Ninh", "Huyện Vụ Bản", "Huyện Xuân Trường", "Huyện Ý Yên",
    ],
  },
  {
    name: "Nghệ An",
    districts: [
      "TP. Vinh", "Thị xã Hoàng Mai", "Thị xã Thái Hòa", "Huyện Anh Sơn", "Huyện Con Cuông",
      "Huyện Diễn Châu", "Huyện Đô Lương", "Huyện Hưng Nguyên", "Huyện Kỳ Sơn", "Huyện Nam Đàn",
      "Huyện Nghi Lộc", "Huyện Nghĩa Đàn", "Huyện Quế Phong", "Huyện Quỳ Châu", "Huyện Quỳ Hợp",
      "Huyện Quỳnh Lưu", "Huyện Tân Kỳ", "Huyện Thanh Chương", "Huyện Tương Dương", "Huyện Yên Thành",
    ],
  },
  {
    name: "Ninh Bình",
    districts: [
      "TP. Hoa Lư", "TP. Tam Điệp", "Huyện Gia Viễn", "Huyện Kim Sơn", "Huyện Nho Quan",
      "Huyện Yên Khánh", "Huyện Yên Mô",
    ],
  },
  {
    name: "Ninh Thuận",
    districts: [
      "TP. Phan Rang - Tháp Chàm", "Huyện Bác Ái", "Huyện Ninh Hải", "Huyện Ninh Phước",
      "Huyện Ninh Sơn", "Huyện Thuận Bắc", "Huyện Thuận Nam",
    ],
  },
  {
    name: "Phú Thọ",
    districts: [
      "TP. Việt Trì", "Thị xã Phú Thọ", "Huyện Cẩm Khê", "Huyện Đoan Hùng", "Huyện Hạ Hòa",
      "Huyện Lâm Thao", "Huyện Phù Ninh", "Huyện Tam Nông", "Huyện Tân Sơn", "Huyện Thanh Ba",
      "Huyện Thanh Sơn", "Huyện Thanh Thủy", "Huyện Yên Lập",
    ],
  },
  {
    name: "Phú Yên",
    districts: [
      "TP. Tuy Hòa", "Thị xã Đông Hòa", "Thị xã Sông Cầu", "Huyện Đồng Xuân", "Huyện Phú Hòa",
      "Huyện Sơn Hòa", "Huyện Sông Hinh", "Huyện Tây Hòa", "Huyện Tuy An",
    ],
  },
  {
    name: "Quảng Bình",
    districts: [
      "TP. Đồng Hới", "Thị xã Ba Đồn", "Huyện Bố Trạch", "Huyện Lệ Thủy", "Huyện Minh Hóa",
      "Huyện Quảng Ninh", "Huyện Quảng Trạch", "Huyện Tuyên Hóa",
    ],
  },
  {
    name: "Quảng Nam",
    districts: [
      "TP. Tam Kỳ", "TP. Hội An", "Thị xã Điện Bàn", "Huyện Bắc Trà My", "Huyện Đại Lộc",
      "Huyện Đông Giang", "Huyện Duy Xuyên", "Huyện Hiệp Đức", "Huyện Nam Giang", "Huyện Nam Trà My",
      "Huyện Núi Thành", "Huyện Phú Ninh", "Huyện Phước Sơn", "Huyện Quế Sơn", "Huyện Tây Giang",
      "Huyện Thăng Bình", "Huyện Tiên Phước",
    ],
  },
  {
    name: "Quảng Ngãi",
    districts: [
      "TP. Quảng Ngãi", "Thị xã Đức Phổ", "Huyện Ba Tơ", "Huyện Bình Sơn", "Huyện Lý Sơn",
      "Huyện Minh Long", "Huyện Mộ Đức", "Huyện Nghĩa Hành", "Huyện Sơn Hà", "Huyện Sơn Tây",
      "Huyện Sơn Tịnh", "Huyện Trà Bồng", "Huyện Tư Nghĩa",
    ],
  },
  {
    name: "Quảng Ninh",
    districts: [
      "TP. Hạ Long", "TP. Cẩm Phả", "TP. Đông Triều", "TP. Móng Cái", "TP. Uông Bí",
      "Thị xã Quảng Yên", "Huyện Ba Chẽ", "Huyện Bình Liêu", "Huyện Cô Tô", "Huyện Đầm Hà",
      "Huyện Hải Hà", "Huyện Tiên Yên", "Huyện Vân Đồn",
    ],
  },
  {
    name: "Quảng Trị",
    districts: [
      "TP. Đông Hà", "Thị xã Quảng Trị", "Huyện Cam Lộ", "Huyện Cồn Cỏ", "Huyện Đakrông",
      "Huyện Gio Linh", "Huyện Hải Lăng", "Huyện Hướng Hóa", "Huyện Triệu Phong", "Huyện Vĩnh Linh",
    ],
  },
  {
    name: "Sóc Trăng",
    districts: [
      "TP. Sóc Trăng", "Thị xã Ngã Năm", "Thị xã Vĩnh Châu", "Huyện Châu Thành", "Huyện Cù Lao Dung",
      "Huyện Kế Sách", "Huyện Long Phú", "Huyện Mỹ Tú", "Huyện Mỹ Xuyên", "Huyện Thạnh Trị",
      "Huyện Trần Đề",
    ],
  },
  {
    name: "Sơn La",
    districts: [
      "TP. Sơn La", "Thị xã Mộc Châu", "Huyện Bắc Yên", "Huyện Mai Sơn", "Huyện Mường La",
      "Huyện Phù Yên", "Huyện Quỳnh Nhai", "Huyện Sông Mã", "Huyện Sốp Cộp", "Huyện Thuận Châu",
      "Huyện Vân Hồ", "Huyện Yên Châu",
    ],
  },
  {
    name: "Tây Ninh",
    districts: [
      "TP. Tây Ninh", "Thị xã Hòa Thành", "Thị xã Trảng Bàng", "Huyện Bến Cầu", "Huyện Châu Thành",
      "Huyện Dương Minh Châu", "Huyện Gò Dầu", "Huyện Tân Biên", "Huyện Tân Châu",
    ],
  },
  {
    name: "Thái Bình",
    districts: [
      "TP. Thái Bình", "Huyện Đông Hưng", "Huyện Hưng Hà", "Huyện Kiến Xương", "Huyện Quỳnh Phụ",
      "Huyện Thái Thụy", "Huyện Tiền Hải", "Huyện Vũ Thư",
    ],
  },
  {
    name: "Thái Nguyên",
    districts: [
      "TP. Thái Nguyên", "TP. Phổ Yên", "TP. Sông Công", "Huyện Đại Từ", "Huyện Định Hóa",
      "Huyện Đồng Hỷ", "Huyện Phú Bình", "Huyện Phú Lương", "Huyện Võ Nhai",
    ],
  },
  {
    name: "Thanh Hóa",
    districts: [
      "TP. Thanh Hóa", "TP. Sầm Sơn", "Thị xã Bỉm Sơn", "Thị xã Nghi Sơn", "Huyện Bá Thước",
      "Huyện Cẩm Thủy", "Huyện Hà Trung", "Huyện Hậu Lộc", "Huyện Hoằng Hóa", "Huyện Lang Chánh",
      "Huyện Mường Lát", "Huyện Nga Sơn", "Huyện Ngọc Lặc", "Huyện Như Thanh", "Huyện Như Xuân",
      "Huyện Nông Cống", "Huyện Quan Hóa", "Huyện Quan Sơn", "Huyện Quảng Xương", "Huyện Thạch Thành",
      "Huyện Thiệu Hóa", "Huyện Thọ Xuân", "Huyện Thường Xuân", "Huyện Triệu Sơn", "Huyện Vĩnh Lộc",
      "Huyện Yên Định",
    ],
  },
  {
    name: "TP. Huế",
    districts: [
      "Quận Phú Xuân", "Quận Thuận Hóa", "Thị xã Hương Thủy", "Thị xã Hương Trà",
      "Thị xã Phong Điền", "Huyện A Lưới", "Huyện Phú Lộc", "Huyện Phú Vang", "Huyện Quảng Điền",
    ],
  },
  {
    name: "Tiền Giang",
    districts: [
      "TP. Mỹ Tho", "TP. Gò Công", "Thị xã Cai Lậy", "Huyện Cái Bè", "Huyện Cai Lậy",
      "Huyện Châu Thành", "Huyện Chợ Gạo", "Huyện Gò Công Đông", "Huyện Gò Công Tây",
      "Huyện Tân Phú Đông", "Huyện Tân Phước",
    ],
  },
  {
    name: "Trà Vinh",
    districts: [
      "TP. Trà Vinh", "Thị xã Duyên Hải", "Huyện Càng Long", "Huyện Cầu Kè", "Huyện Cầu Ngang",
      "Huyện Châu Thành", "Huyện Duyên Hải", "Huyện Tiểu Cần", "Huyện Trà Cú",
    ],
  },
  {
    name: "Tuyên Quang",
    districts: [
      "TP. Tuyên Quang", "Huyện Chiêm Hóa", "Huyện Hàm Yên", "Huyện Lâm Bình", "Huyện Na Hang",
      "Huyện Sơn Dương", "Huyện Yên Sơn",
    ],
  },
  {
    name: "Vĩnh Long",
    districts: [
      "TP. Vĩnh Long", "Thị xã Bình Minh", "Huyện Bình Tân", "Huyện Long Hồ", "Huyện Mang Thít",
      "Huyện Tam Bình", "Huyện Trà Ôn", "Huyện Vũng Liêm",
    ],
  },
  {
    name: "Vĩnh Phúc",
    districts: [
      "TP. Vĩnh Yên", "TP. Phúc Yên", "Huyện Bình Xuyên", "Huyện Lập Thạch", "Huyện Sông Lô",
      "Huyện Tam Đảo", "Huyện Tam Dương", "Huyện Vĩnh Tường", "Huyện Yên Lạc",
    ],
  },
  {
    name: "Yên Bái",
    districts: [
      "TP. Yên Bái", "Thị xã Nghĩa Lộ", "Huyện Lục Yên", "Huyện Mù Cang Chải", "Huyện Trạm Tấu",
      "Huyện Trấn Yên", "Huyện Văn Chấn", "Huyện Văn Yên", "Huyện Yên Bình",
    ],
  },
];

export function getDistrictsByProvince(provinceName: string): string[] {
  return VIETNAM_PROVINCES.find((p) => p.name === provinceName)?.districts ?? [];
}
