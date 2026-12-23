export interface CuratedNodeSpec {
  year: number;
  endYear?: number;
  dateText: string;
  title: string;
  description: string;
  preferredSlugs: string[];
  fallbackKeywords?: string[];
}

export interface CuratedTimelineSpec {
  timelineSlug: string;
  /** Nếu có thì cập nhật title của cả Timeline & Topic (giữ nguyên slug). */
  newTitle?: string;
  nodes: CuratedNodeSpec[];
}

export const VN_CURATED_TIMELINES: CuratedTimelineSpec[] = [
  // 1. Thời kỳ nguyên thủy
  {
    timelineSlug: 'thoi-ky-nguyen-thuy',
    nodes: [
      {
        year: -500000,
        endYear: -400000,
        dateText: 'Khoảng 500.000 – 400.000 năm trước',
        title: 'Dấu tích Người đứng thẳng tại Thẩm Khuyên – Thẩm Hai',
        description:
          'Những hóa thạch răng người cổ Homo erectus ở Lạng Sơn khẳng định sự hiện diện sớm của con người trên lãnh thổ Việt Nam.',
        preferredSlugs: [
          'hoa-thach-rang-nguoi-co-tham-khuyen-tham-hai',
          'nguoi-dung-thang-homo-erectus-tai-viet-nam',
        ],
        fallbackKeywords: ['Thẩm Khuyên', 'Thẩm Hai', 'Homo Erectus'],
      },
      {
        year: -400000,
        endYear: -300000,
        dateText: 'Khoảng 400.000 – 300.000 năm trước',
        title: 'Di tích Núi Đọ và kỹ nghệ mảnh tước Đá cũ sơ kỳ',
        description:
          'Các công cụ chặt thô và mảnh tước bằng đá bazan tại Thanh Hóa phản ánh bước đầu chế tác công cụ lao động của người nguyên thủy.',
        preferredSlugs: [
          'di-tich-nui-do',
          'ky-thuat-che-tac-manh-tuoc-clacton-nui-do',
        ],
        fallbackKeywords: ['Núi Đọ', 'mảnh tước', 'Quan Yên'],
      },
      {
        year: -41000,
        endYear: -23000,
        dateText: 'Khoảng 41.000 – 23.000 năm trước',
        title: 'Văn hóa Ngườm – Kỹ nghệ mảnh tước cuội',
        description:
          'Mái đá Ngườm (Thái Nguyên) đánh dấu bước phát triển của kỹ nghệ mảnh tước nhỏ, nối liền giai đoạn cuối Đá cũ sang tiền sử miền núi Bắc Bộ.',
        preferredSlugs: ['van-hoa-nguom-ky-nghe-manh-tuoc'],
        fallbackKeywords: ['Ngườm', 'mảnh tước'],
      },
      {
        year: -30000,
        endYear: -1000,
        dateText: 'Khoảng 30.000 – 1.000 năm trước',
        title: 'Quần thể Tràng An tiền sử',
        description:
          'Chuỗi di chỉ hang động karst tại Ninh Bình ghi nhận sự thích ứng bền bỉ của cư dân tiền sử qua nhiều chu kỳ biển tiến – biển thoái.',
        preferredSlugs: ['van-hoa-trang-an-tien-su'],
        fallbackKeywords: ['Tràng An', 'Con Moong'],
      },
      {
        year: -20000,
        endYear: -11000,
        dateText: 'Khoảng 20.000 – 11.000 năm trước',
        title: 'Văn hóa Sơn Vi cuối thời Đá cũ',
        description:
          'Cư dân Sơn Vi chủ yếu cư trú ngoài trời trên các thềm sông vùng trung du, sử dụng công cụ cuội ghè đẽo và săn bắt – hái lượm.',
        preferredSlugs: [
          'van-hoa-son-vi',
          'phuong-thuc-cu-tru-va-to-chuc-xa-hoi-cua-cu-dan-son-vi',
        ],
        fallbackKeywords: ['Sơn Vi', 'Con Moong'],
      },
      {
        year: -18000,
        endYear: -7000,
        dateText: 'Khoảng 18.000 – 7.000 năm trước',
        title: 'Văn hóa Soi Nhụ vùng vịnh Hạ Long',
        description:
          'Cư dân hang động ven biển Đông Bắc khai thác nhuyễn thể biển sớm và đặt nền móng cho truyền thống thích ứng môi trường biển đảo.',
        preferredSlugs: ['van-hoa-soi-nhu'],
        fallbackKeywords: ['Soi Nhụ', 'Hạ Long'],
      },
      {
        year: -12000,
        endYear: -7000,
        dateText: 'Khoảng 12.000 – 7.000 năm trước',
        title: 'Văn hóa Hòa Bình – Bắc Sơn và bước ngoặt mài đá',
        description:
          'Kỹ thuật mài lưỡi rìu, sản xuất gốm sơ khai và mầm mống nông nghiệp xuất hiện, mở ra kỷ nguyên thời đại Đá mới ở Việt Nam.',
        preferredSlugs: [
          'van-hoa-hoa-binh',
          'van-hoa-bac-son',
          'ky-thuat-mai-da-va-riu-bac-son',
        ],
        fallbackKeywords: ['Hòa Bình', 'Bắc Sơn'],
      },
      {
        year: -5000,
        endYear: -2000,
        dateText: 'Khoảng 5.000 – 2.000 năm TCN',
        title: 'Văn hóa Cái Bèo, Đa Bút và Quỳnh Văn',
        description:
          'Các cộng đồng ven biển và cồn sò điệp phát triển kỹ thuật gốm đáy nhọn, đánh bắt thủy sản và định cư lâu dài trước khi bước vào thời đại kim khí.',
        preferredSlugs: [
          'van-hoa-cai-beo-bien-dao',
          'van-hoa-da-but',
          'van-hoa-quynh-van',
        ],
        fallbackKeywords: ['Cái Bèo', 'Đa Bút', 'Quỳnh Văn'],
      },
    ],
  },

  // 2. Thời dựng nước (Hùng Vương – Âu Lạc)
  {
    timelineSlug: 'thoi-dung-nuoc',
    nodes: [
      {
        year: -2500,
        endYear: -1000,
        dateText: 'Khoảng 2.500 – 1.000 TCN',
        title: 'Văn hóa Hạ Long ven biển Đông Bắc',
        description:
          'Cư dân cổ vùng vịnh Hạ Long phát triển mạnh kỹ nghệ mài đá tinh xảo, làm gốm bích quy và giao thương đường biển sớm.',
        preferredSlugs: ['van-hoa-ha-long', 'di-chi-ngoc-vung'],
        fallbackKeywords: ['Hạ Long', 'Hồng Bàng'],
      },
      {
        year: -2000,
        endYear: -1500,
        dateText: 'Khoảng 2.000 – 1.500 TCN',
        title: 'Văn hóa Phùng Nguyên – Bình minh thời đại đồng thau',
        description:
          'Cư dân châu thổ sông Hồng làm chủ kỹ thuật chế tác đồ đá đối xứng và xuất hiện những dấu tích xỉ đồng sớm nhất.',
        preferredSlugs: [
          'van-hoa-phung-nguyen',
          'van-hoa-phung-nguyen-so-ky-dong-thau',
          'di-chi-go-bong-va-xi-dong-phung-nguyen',
        ],
        fallbackKeywords: ['Phùng Nguyên', 'Gò Bông'],
      },
      {
        year: -1500,
        endYear: -1000,
        dateText: 'Khoảng 1.500 – 1.000 TCN',
        title: 'Văn hóa Đồng Đậu và bước tiến đúc đồng',
        description:
          'Kỹ nghệ luyện kim và đúc đồng thau phát triển mạnh tại các trung tâm lớn như Thành Dền, cung cấp nhiều công cụ và vũ khí.',
        preferredSlugs: ['van-hoa-dong-dau', 'trung-tam-duc-dong-thanh-den'],
        fallbackKeywords: ['Đồng Đậu', 'Thành Dền'],
      },
      {
        year: -1000,
        endYear: -800,
        dateText: 'Khoảng 1.000 – 800 TCN',
        title: 'Văn hóa Gò Mun tiền Đông Sơn',
        description:
          'Đồ đồng chiếm tỷ lệ vượt trội trong công cụ sản xuất và vũ khí, cùng nghệ thuật trang trí hình học chuẩn bị trực tiếp cho thời Đông Sơn.',
        preferredSlugs: ['van-hoa-go-mun', 'my-thuat-hinh-hoc-tren-gom-go-mun'],
        fallbackKeywords: ['Gò Mun', 'gốm'],
      },
      {
        year: -700,
        endYear: -258,
        dateText: 'Thế kỷ VII – III TCN',
        title: 'Văn hóa Đông Sơn và đỉnh cao trống đồng',
        description:
          'Nền văn minh lúa nước Bắc Bộ đạt tới đỉnh cao rực rỡ với biểu tượng trống đồng Ngọc Lũ, thạp đồng Đào Thịnh và kỹ thuật luyện kim tinh xảo.',
        preferredSlugs: [
          'van-hoa-dong-son',
          'trong-dong-ngoc-lu',
          'thap-dong-dao-thinh',
        ],
        fallbackKeywords: ['Đông Sơn', 'Ngọc Lũ'],
      },
      {
        year: -700,
        endYear: -258,
        dateText: 'Khoảng thế kỷ VII – năm 258 TCN',
        title: 'Nước Văn Lang và thời đại Hùng Vương',
        description:
          'Nhà nước sơ khai đầu tiên của người Việt cổ hình thành trên nền tảng 15 bộ do Hùng Vương đứng đầu cùng tầng lớp Lạc hầu, Lạc tướng.',
        preferredSlugs: ['nuoc-van-lang', 'muoi-lam-bo-van-lang', 'lac-tuong-lac-hau'],
        fallbackKeywords: ['Văn Lang', 'Hùng Vương'],
      },
      {
        year: -257,
        endYear: -179,
        dateText: '257 – 179 TCN',
        title: 'Nước Âu Lạc, An Dương Vương và thành Cổ Loa',
        description:
          'Thục Phán hợp nhất Tây Âu – Lạc Việt lập nên Âu Lạc, đóng đô tại thành Cổ Loa kiên cố với kỹ thuật quân sự nổi tiếng như nỏ liên châu và mũi tên đồng.',
        preferredSlugs: ['nuoc-au-lac', 'an-duong-vuong', 'thanh-co-loa'],
        fallbackKeywords: ['Âu Lạc', 'Cổ Loa', 'An Dương Vương'],
      },
      {
        year: -218,
        endYear: -208,
        dateText: '218 – 208 TCN',
        title: 'Cuộc kháng chiến chống Tần thắng lợi',
        description:
          'Quân dân Âu Lạc phối hợp cùng các bộ lạc Bách Việt kiên cường đánh bại cuộc viễn chinh của nhà Tần, bảo vệ vững chắc nền độc lập.',
        preferredSlugs: [
          'khang-chien-chong-tan',
          'chien-dich-binh-dinh-bach-viet-cua-uy-do-thu',
        ],
        fallbackKeywords: ['chống Tần', 'Đồ Thư'],
      },
    ],
  },

  // 3. Thời kỳ Bắc thuộc (179 TCN – 905)
  {
    timelineSlug: 'bac-thuoc',
    nodes: [
      {
        year: -179,
        endYear: -111,
        dateText: '179 – 111 TCN',
        title: 'Triệu Đà sáp nhập Âu Lạc vào Nam Việt',
        description:
          'Sau khi Âu Lạc sụp đổ năm 179 TCN, Triệu Đà đặt hai quận Giao Chỉ và Cửu Chân nhưng vẫn giữ chế độ cai trị gián tiếp qua các Lạc tướng.',
        preferredSlugs: [
          'trieu-da',
          'au-lac-duoi-ach-thong-tri-cua-nam-viet',
          'giao-chi-cuu-chan-thoi-trieu',
        ],
        fallbackKeywords: ['Triệu Đà', 'Nam Việt'],
      },
      {
        year: -111,
        dateText: '111 TCN',
        title: 'Chiến tranh Hán – Nam Việt mở đầu ách đô hộ nhà Hán',
        description:
          'Nhà Tây Hán tiêu diệt Nam Việt, trực tiếp thiết lập hệ thống quận huyện tại Giao Chỉ, Cửu Chân và Nhật Nam.',
        preferredSlugs: [
          'chien-tranh-han-nam-viet-111-tcn',
          'thiet-che-giao-chau-thoi-tay-han',
        ],
        fallbackKeywords: ['Hán – Nam Việt', 'Tây Hán'],
      },
      {
        year: 40,
        endYear: 43,
        dateText: '40 – 43',
        title: 'Khởi nghĩa Hai Bà Trưng',
        description:
          'Trưng Trắc và Trưng Nhị phất cờ khởi nghĩa tại Mê Linh, đánh đuổi Tô Định và giành quyền tự chủ trong ba năm trước cuộc phản công của Mã Viện.',
        preferredSlugs: [
          'khoi-nghia-hai-ba-trung',
          'hoi-the-hat-mon-va-loi-the-hai-ba-trung',
          'tran-cam-khe-43',
        ],
        fallbackKeywords: ['Hai Bà Trưng', 'Mã Viện'],
      },
      {
        year: 157,
        endYear: 184,
        dateText: '157 – 184',
        title: 'Khởi nghĩa Chu Đạt và Lương Long',
        description:
          'Chu Đạt ở Cửu Chân (157) và Lương Long ở Giao Chỉ (178–184) liên tiếp nổi dậy, làm suy yếu nghiêm trọng bộ máy cai trị Đông Hán.',
        preferredSlugs: [
          'khoi-nghia-chu-dat',
          'khoi-nghia-luong-long-va-binh-bien-giao-chi',
        ],
        fallbackKeywords: ['Chu Đạt', 'Lương Long'],
      },
      {
        year: 248,
        dateText: '248',
        title: 'Khởi nghĩa Bà Triệu chống nhà Đông Ngô',
        description:
          'Triệu Thị Trinh lãnh đạo nhân dân Cửu Chân khởi nghĩa với khí phách bất khuất, khiến quan quân nhà Ngô phải khiếp sợ.',
        preferredSlugs: [
          'khoi-nghia-ba-trieu',
          'chien-luy-bo-dien-va-tran-dia-phu-dien',
        ],
        fallbackKeywords: ['Bà Triệu', 'Đông Ngô'],
      },
      {
        year: 468,
        endYear: 485,
        dateText: '468 – 485',
        title: 'Khởi nghĩa Lý Trường Nhân ở Giao Châu',
        description:
          'Lý Trường Nhân cùng em họ Lý Thúc Hiến giành quyền tự chủ thực tế suốt gần hai thập niên dưới thời Nam triều Lưu Tống và Nam Tề.',
        preferredSlugs: ['khoi-nghia-ly-truong-nhan-468-485'],
        fallbackKeywords: ['Lý Trường Nhân', 'Giao Châu'],
      },
      {
        year: 542,
        endYear: 544,
        dateText: '542 – 544',
        title: 'Khởi nghĩa Lý Bí và sự ra đời nước Vạn Xuân',
        description:
          'Lý Bí đánh đuổi quân nhà Lương, xưng Lý Nam Đế và lập nước Vạn Xuân năm 544 – dấu mốc khẳng định ý thức độc lập tự chủ của người Việt.',
        preferredSlugs: ['nha-nuoc-van-xuan', 'trieu-quang-phuc'],
        fallbackKeywords: ['Vạn Xuân', 'Lý Bí'],
      },
      {
        year: 602,
        endYear: 603,
        dateText: '602 – 603',
        title: 'Nhà Tùy xâm lược và chấm dứt nước Vạn Xuân',
        description:
          'Tướng Tùy Lưu Phương tiến quân đánh bại Hậu Lý Nam Đế Lý Phật Tử, đưa Giao Châu trở lại dưới ách đô hộ Tùy – Đường.',
        preferredSlugs: [
          'chien-dich-xam-luoc-giao-chau-cua-luu-phuong-603',
          'hanh-chinh-giao-chau-thoi-tuy',
        ],
        fallbackKeywords: ['Lưu Phương', 'nhà Tùy'],
      },
      {
        year: 713,
        endYear: 722,
        dateText: '713 – 722',
        title: 'Khởi nghĩa Mai Hắc Đế (Mai Thúc Loan)',
        description:
          'Từ Hoan Châu, Mai Thúc Loan liên kết với Lâm Ấp, Chân Lạp đánh chiếm thành Tống Bình, xưng đế chống ách thống trị nhà Đường.',
        preferredSlugs: [
          'mai-thuc-loan-va-khoi-nghia-hoan-chau-713-722',
          'mai-thuc-loan',
        ],
        fallbackKeywords: ['Mai Thúc Loan', 'Mai Hắc Đế'],
      },
      {
        year: 766,
        endYear: 791,
        dateText: '766 – 791',
        title: 'Khởi nghĩa Phùng Hưng (Bố Cái Đại Vương)',
        description:
          'Phùng Hưng cùng nghĩa quân bao vây phủ thành Tống Bình, giành lại quyền cai quản đất nước trong nhiều năm trước khi nhà Đường tái chiếm.',
        preferredSlugs: ['phung-hung', 'khoi-nghia-duong-thanh-819-820'],
        fallbackKeywords: ['Phùng Hưng', 'Bố Cái Đại Vương'],
      },
    ],
  },

  // 4. Các vương quốc cổ Champa và Phù Nam
  {
    timelineSlug: 'vuong-quoc-co-champa-phu-nam',
    nodes: [
      {
        year: -1500,
        endYear: -500,
        dateText: 'Khoảng 1.500 – 500 TCN',
        title: 'Văn hóa Tiền Sa Huỳnh ven biển miền Trung',
        description:
          'Các di chỉ Tiền Sa Huỳnh đặt nền móng gốm sứ, mộ chum và kỹ thuật luyện kim cho nền văn hóa biển đảo rực rỡ tại miền Trung.',
        preferredSlugs: ['van-hoa-tien-sa-huynh'],
        fallbackKeywords: ['Tiền Sa Huỳnh', 'Sa Huỳnh'],
      },
      {
        year: -1000,
        endYear: 100,
        dateText: 'Khoảng 1.000 TCN – thế kỷ I',
        title: 'Văn hóa Sa Huỳnh và Văn hóa Đồng Nai thời đại sắt',
        description:
          'Tại miền Trung, văn hóa Sa Huỳnh nổi bật với mộ chum, trang sức mã não – thủy tinh và hải thương Biển Đông; cùng thời, văn hóa Đồng Nai (1000 TCN – 0) ở Đông Nam Bộ phát triển nghề luyện kim, đàn đá và đặt tiền đề cư trú Nam Bộ.',
        preferredSlugs: ['van-hoa-sa-huynh-nen-tang-kim-khi-va-dau-an-bien-mien-trung'],
        fallbackKeywords: ['Sa Huỳnh', 'Đồng Nai', 'kim khí'],
      },
      {
        year: 1,
        endYear: 630,
        dateText: 'Thế kỷ I – VII',
        title: 'Vương quốc Phù Nam và cảng thị Óc Eo',
        description:
          'Ở đồng bằng sông Cửu Long, Vương quốc Phù Nam phát triển rực rỡ dựa trên nền văn hóa Óc Eo, hệ thống kênh đào cổ và thương mại hàng hải quốc tế.',
        preferredSlugs: [
          'vuong-quoc-phu-nam',
          'van-hoa-oc-eo',
          'he-thong-kenh-dao-co-phu-nam',
        ],
        fallbackKeywords: ['Phù Nam', 'Óc Eo'],
      },
      {
        year: 192,
        dateText: '192',
        title: 'Khu Liên lập nước Lâm Ấp (tiền thân Champa)',
        description:
          'Tiếp nối cuộc khởi nghĩa Tượng Lâm năm 137, Khu Liên dựng nên nhà nước Lâm Ấp độc lập khỏi ách đô hộ nhà Đông Hán.',
        preferredSlugs: [
          'khu-lien',
          'khoi-nghia-khu-lien-137-va-tien-de-doc-lap-cua-lam-ap',
          'vuong-quoc-champa',
        ],
        fallbackKeywords: ['Khu Liên', 'Lâm Ấp'],
      },
      {
        year: 380,
        endYear: 700,
        dateText: 'Thế kỷ IV – VII',
        title: 'Thánh địa Mỹ Sơn và chữ viết cổ Champa',
        description:
          'Các vương triều Lâm Ấp xây dựng quần thể đền tháp Mỹ Sơn thờ thần Shiva, tiếp biến văn hóa Ấn Độ và hình thành chữ Chăm cổ.',
        preferredSlugs: ['thanh-dia-my-son', 'chu-cham-co', 'bia-vo-canh'],
        fallbackKeywords: ['Mỹ Sơn', 'Chăm cổ'],
      },
      {
        year: 550,
        endYear: 650,
        dateText: 'Giữa thế kỷ VI – VII',
        title: 'Phù Nam suy yếu trước sự trỗi dậy của Chân Lạp',
        description:
          'Sự chuyển dịch tuyến hải thương và các cuộc chinh phạt từ Chân Lạp khép lại thời kỳ hoàng kim của đế chế hàng hải Phù Nam.',
        preferredSlugs: [
          'nguyen-nhan-kinh-te-va-dia-ly-dan-den-suy-vong-phu-nam',
          'su-trỗi-day-cua-chan-lap-va-kinh-do-sambor-prei-kuk',
        ],
        fallbackKeywords: ['Chân Lạp', 'suy vong Phù Nam'],
      },
      {
        year: 757,
        endYear: 898,
        dateText: 'Thế kỷ VIII – IX',
        title: 'Hoàn Vương quốc, tháp Hòa Lai và vương triều Indrapura',
        description:
          'Trung tâm quyền lực Champa chuyển qua Hoàn Vương rồi Indrapura (Đồng Dương), tạo nên những kiệt tác kiến trúc tháp gạch và Phật giáo Đại thừa.',
        preferredSlugs: [
          'vua-prithi-indravarman-va-su-khoi-dau-hoan-vuong-quoc',
          'nhom-den-thap-hoa-lai-ninh-thuan',
          'vua-indravarman-ii-va-su-thanh-lap-vuong-trieu-indrapura',
        ],
        fallbackKeywords: ['Hòa Lai', 'Indrapura'],
      },
    ],
  },

  // 5. Thời kỳ tự chủ (905 – 1009)
  {
    timelineSlug: 'thoi-ky-tu-chu',
    nodes: [
      {
        year: 905,
        endYear: 931,
        dateText: '905 – 931',
        title: 'Họ Khúc và Dương Đình Nghệ giành quyền tự chủ',
        description:
          'Khúc Thừa Dụ nắm giữ chức Tiết độ sứ Tĩnh Hải quân (905), Khúc Hạo cải cách nội trị và Dương Đình Nghệ đánh tan quân Nam Hán lần thứ nhất (931).',
        preferredSlugs: [
          'khuc-thua-du',
          'khuc-hao',
          'duong-dinh-nghe',
        ],
        fallbackKeywords: ['Khúc Thừa Dụ', 'Khúc Hạo', 'Dương Đình Nghệ'],
      },
      {
        year: 938,
        dateText: '938',
        title: 'Chiến thắng Bạch Đằng năm 938',
        description:
          'Ngô Quyền bày trận cọc gỗ bịt sắt lợi dụng thủy triều trên sông Bạch Đằng, đánh tan thủy quân Nam Hán và chấm dứt hơn 1.000 năm Bắc thuộc.',
        preferredSlugs: [
          'tran-dia-mai-phuc-song-bach-dang-938',
          'bo-tri-luc-luong-tran-bach-dang-938',
          'ngo-quyen-dep-noi-phan-kieu-cong-tien',
        ],
        fallbackKeywords: ['Bạch Đằng 938', 'Ngô Quyền'],
      },
      {
        year: 939,
        endYear: 944,
        dateText: '939 – 944',
        title: 'Ngô Quyền xưng vương và định đô tại Cổ Loa',
        description:
          'Nhà Ngô thiết lập triều nghi, phẩm phục và chọn Cổ Loa làm kinh đô, khẳng định sự phục hưng quốc thống độc lập.',
        preferredSlugs: [
          'co-loa-kinh-do-thoi-ngo',
          'thiet-lap-trieu-chinh-thoi-ngo-vuong',
        ],
        fallbackKeywords: ['Cổ Loa', 'nhà Ngô'],
      },
      {
        year: 944,
        endYear: 968,
        dateText: '944 – 968',
        title: 'Loạn 12 sứ quân cát cứ',
        description:
          'Sau khi Ngô Quyền mất, chính quyền trung ương suy yếu dẫn tới tình trạng 12 thế lực quân phiệt chia cắt, đặt đất nước trước nguy cơ ngoại xâm.',
        preferredSlugs: ['loan-12-su-quan-944-968', 'loan-muoi-hai-su-quan'],
        fallbackKeywords: ['12 sứ quân', 'Dương Tam Kha'],
      },
      {
        year: 968,
        endYear: 974,
        dateText: '968 – 974',
        title: 'Đinh Bộ Lĩnh lập nước Đại Cồ Việt và đúc tiền Thái Bình',
        description:
          'Sau khi dẹp loạn 12 sứ quân, Đinh Bộ Lĩnh xưng hoàng đế, đặt quốc hiệu Đại Cồ Việt đóng đô ở Hoa Lư, đúc đồng tiền Thái Bình hưng bảo (970) và lập Thập đạo quân.',
        preferredSlugs: [
          'dinh-bo-linh-lap-dai-co-viet-968',
          'dinh-tien-hoang-dinh-bo-linh',
          'nha-nuoc-dai-co-viet-thoi-dinh',
        ],
        fallbackKeywords: ['Đinh Bộ Lĩnh', 'Đại Cồ Việt', 'Hoa Lư'],
      },
      {
        year: 980,
        endYear: 981,
        dateText: '980 – 981',
        title: 'Lê Hoàn lập nhà Tiền Lê và phá Tống năm 981',
        description:
          'Trước họa xâm lăng của nhà Tống, Thái hậu Dương Vân Nga trao áo long cổn cho Lê Hoàn; nhà Tiền Lê ra đời và đánh bại hoàn toàn đạo quân Hầu Nhân Bảo.',
        preferredSlugs: [
          'le-hoan-lap-nha-tien-le-chong-tong-981',
          'khang-chien-chong-tong-981',
          'tran-bach-dang-nam-981',
        ],
        fallbackKeywords: ['Lê Hoàn', 'Tiền Lê', 'chống Tống 981'],
      },
      {
        year: 987,
        endYear: 1002,
        dateText: '987 – 1002',
        title: 'Củng cố nội trị và ngoại giao thời Tiền Lê',
        description:
          'Lê Đại Hành khởi xướng lễ cày Tịch điền (987), đúc tiền Thiên Phúc trấn bảo, cải cách hành chính Lộ – Phủ – Châu (1002) và giữ thế đối đẳng với nhà Tống.',
        preferredSlugs: [
          'nghi-le-cay-tich-dien-doi-son-le-dai-hanh',
          'cai-cach-hanh-chinh-le-dai-hanh-1002',
          'ngoai-giao-viet-tong-thoi-tien-le',
        ],
        fallbackKeywords: ['Tịch điền', 'Lê Đại Hành'],
      },
    ],
  },

  // 6. Nhà Lý thành lập & Thăng Long
  {
    timelineSlug: 'nha-ly',
    nodes: [
      {
        year: 974,
        endYear: 1009,
        dateText: '974 – 1009',
        title: 'Lý Công Uẩn xuất thân vùng Cổ Pháp',
        description:
          'Lớn lên dưới sự giáo dưỡng của thiền sư Lý Khánh Văn và Vạn Hạnh, Lý Công Uẩn sớm trưởng thành thành vị võ quan trụ cột tại Hoa Lư.',
        preferredSlugs: [
          'ly-cong-uan-va-than-the-co-phap',
          'ly-khanh-van-va-su-van-hanh-giao-duong-ly-thai-to',
        ],
        fallbackKeywords: ['Lý Công Uẩn', 'Cổ Pháp', 'Vạn Hạnh'],
      },
      {
        year: 1009,
        dateText: '1009',
        title: 'Đào Cam Mộc suy tôn Lý Công Uẩn lập nhà Lý',
        description:
          'Sau khi Lê Long Đĩnh qua đời, triều thần cùng thiền sư Vạn Hạnh và Đào Cam Mộc đồng thuận đưa Lý Công Uẩn lên ngôi, mở ra triều đại Lý trường tồn hơn 200 năm.',
        preferredSlugs: [
          'dao-cam-moc-va-cuoc-van-dong-dua-ly-cong-uan-len-ngoi',
          'sam-ky-cay-gao-co-phap-va-du-bao-ly-trieu',
        ],
        fallbackKeywords: ['Đào Cam Mộc', 'Lý Thái Tổ'],
      },
      {
        year: 1010,
        dateText: '1010',
        title: 'Chiếu dời đô và định đô tại Thăng Long',
        description:
          'Lý Thái Tổ ban Chiếu dời đô từ vùng núi Hoa Lư về thành Đại La và đổi tên thành Thăng Long, mở ra tầm nhìn phát triển lâu dài tại trung tâm châu thổ sông Hồng.',
        preferredSlugs: ['chieu-doi-do-va-su-kien-dinh-do-thang-long-1010'],
        fallbackKeywords: ['Chiếu dời đô', 'Thăng Long'],
      },
      {
        year: 1042,
        dateText: '1042',
        title: 'Ban hành bộ luật Hình thư thời Lý Thái Tông',
        description:
          'Bộ luật thành văn đầu tiên trong lịch sử Việt Nam ra đời, chuẩn hóa việc xét xử và khẳng định năng lực pháp trị của nhà nước phong kiến tự chủ.',
        preferredSlugs: ['hinh-thu-bo-luat-thoi-ly'],
        fallbackKeywords: ['Hình thư', 'Lý Thái Tông'],
      },
      {
        year: 1054,
        dateText: '1054',
        title: 'Lý Thánh Tông đổi quốc hiệu thành Đại Việt',
        description:
          'Từ Đại Cồ Việt sang Đại Việt, tên gọi mới thể hiện tầm vóc tự cường và bản lĩnh văn hiến ngang hàng với phương Bắc.',
        preferredSlugs: ['ly-thanh-tong-quoc-hieu-dai-viet-1054'],
        fallbackKeywords: ['Đại Việt', 'Lý Thánh Tông'],
      },
      {
        year: 1069,
        endYear: 1075,
        dateText: '1069 – 1075',
        title: 'Bình Chiêm 1069 và khoa thi Minh kinh bác học 1075',
        description:
          'Đại Việt mở rộng lãnh thổ với ba châu Bố Chính, Địa Lý, Ma Linh (1069) và mở khoa thi Nho học đầu tiên năm 1075 do Lê Văn Thịnh đỗ đầu.',
        preferredSlugs: [
          'chien-dich-binh-chiem-1069-ly-thanh-tong',
          'khoa-thi-minh-kinh-bac-hoc-1075',
        ],
        fallbackKeywords: ['bình Chiêm 1069', 'Minh kinh bác học', 'Lê Văn Thịnh'],
      },
    ],
  },

  // 7. Chính trị, kinh tế, văn hóa thời Lý
  {
    timelineSlug: 'chinh-tri-kinh-te-van-hoa-ly',
    nodes: [
      {
        year: 1010,
        endYear: 1030,
        dateText: '1010 – 1030',
        title: 'Quy hoạch Hoàng thành Thăng Long và hệ thống Lộ – Phủ',
        description:
          'Triều Lý xây dựng kinh thành ba vòng thành quy củ, đồng thời phân chia địa phương theo hệ thống lộ, phủ, hương, giáp để củng cố quản lý tập quyền.',
        preferredSlugs: [
          'cau-truc-ba-lop-cua-kinh-thanh-thang-long-thoi-ly',
          'to-chuc-hanh-chinh-dia-phuong-thoi-ly',
        ],
        fallbackKeywords: ['Thăng Long', 'lộ phủ'],
      },
      {
        year: 1042,
        dateText: '1042',
        title: 'Hình thư và chính sách bảo vệ sức kéo nông nghiệp',
        description:
          'Cùng với việc ban hành bộ Hình thư, nhà Lý nghiêm cấm giết mổ trâu bò trái phép nhằm bảo vệ nền tảng sản xuất nông nghiệp lúa nước.',
        preferredSlugs: [
          'hinh-thu-bo-luat-thoi-ly',
          'chinh-sach-bao-ve-suc-keo-nong-nghiep-thoi-ly',
        ],
        fallbackKeywords: ['Hình thư', 'sức kéo'],
      },
      {
        year: 1049,
        endYear: 1057,
        dateText: '1049 – 1057',
        title: 'Hưng thịnh Phật giáo: Chùa Diên Hựu và tháp Báo Thiên',
        description:
          'Phật giáo trở thành quốc giáo ảnh hưởng sâu sắc tới triều chính, để lại những tuyệt tác kiến trúc và điêu khắc đá như chùa Một Cột, tháp Báo Thiên, chùa Phật Tích.',
        preferredSlugs: [
          'chua-dien-huu-va-kien-truc-mot-cot-thoi-ly',
          'bao-thap-dai-thang-tu-thien-bao-thien',
          'nghe-thuat-cham-khac-da-chua-phat-tich-va-chua-dam',
        ],
        fallbackKeywords: ['Diên Hựu', 'Báo Thiên', 'Phật Tích'],
      },
      {
        year: 1075,
        endYear: 1086,
        dateText: '1075 – 1086',
        title: 'Khởi đầu khoa cử Nho học và Hàn lâm viện',
        description:
          'Khoa thi Minh kinh bác học (1075), khoa thi Lại viên (1077) và Hàn lâm viện (1086) đánh dấu bước chuyển sang đội ngũ quan liêu học thức chuyên nghiệp.',
        preferredSlugs: [
          'khoa-thi-minh-kinh-bac-hoc-1075',
          'khoa-thi-lai-vien-1077-va-tuyen-dung-lai-chuc',
          'han-lam-vien-va-chuc-hoc-si-thoi-ly',
        ],
        fallbackKeywords: ['Hàn lâm viện', 'Lại viên'],
      },
      {
        year: 1108,
        endYear: 1149,
        dateText: '1108 – 1149',
        title: 'Trị thủy sông Hồng và thương cảng quốc tế Vân Đồn',
        description:
          'Nhà Lý đắp đê Cơ Xá bảo vệ Thăng Long (1108) và mở thương cảng Vân Đồn (1149) đón thuyền buôn các nước Đông Nam Á và Trung Hoa.',
        preferredSlugs: [
          'lich-su-dap-de-tri-thuy-song-hong-tu-thoi-ly-tran-den-nha-nguyen',
          'thuong-cang-van-don-va-giao-thuong-dong-nam-a',
        ],
        fallbackKeywords: ['Vân Đồn', 'đê điều'],
      },
      {
        year: 1175,
        endYear: 1209,
        dateText: '1175 – 1209',
        title: 'Khủng hoảng cuối thời Lý và loạn Quách Bốc',
        description:
          'Tệ ngoại thích, nạn hỗn quan hỗn quân cùng thiên tai dịch bệnh khiến triều Lý suy yếu nhanh chóng, đỉnh điểm là cuộc binh biến Quách Bốc năm 1209.',
        preferredSlugs: [
          'ly-cao-tong-va-su-suy-thoai-cua-vuong-trieu-ly',
          'loan-quach-boc-va-su-kien-ly-cao-tong-lanh-nan-1209',
        ],
        fallbackKeywords: ['Quách Bốc', 'Lý Cao Tông'],
      },
    ],
  },

  // 8. Kháng chiến chống Tống (1075 – 1077)
  {
    timelineSlug: 'khang-chien-chong-tong-1075-1077',
    nodes: [
      {
        year: 1068,
        endYear: 1075,
        dateText: '1068 – 1075',
        title: 'Tân pháp Vương An Thạch và mưu đồ xâm lược Đại Việt',
        description:
          'Nhằm giải quyết khủng hoảng nội bộ, triều Tống tích cực tích trữ lương thảo, binh lực tại Ung Châu, Khâm Châu chuẩn bị đánh Đại Việt.',
        preferredSlugs: [
          'vuong-an-thach-va-tan-phap-tong-than-tong',
          'ly-thuong-kiet-va-than-the-phuong-thai-hoa',
        ],
        fallbackKeywords: ['Vương An Thạch', 'Lý Thường Kiệt'],
      },
      {
        year: 1075,
        dateText: 'Tháng 10/1075',
        title: 'Chủ trương "Tiên phát chế nhân" và Phạt Tống lộ bố văn',
        description:
          'Lý Thường Kiệt cùng Tông Đản chủ động mở đợt tập kích các căn cứ biên giới nhà Tống và công bố bản tuyên cáo chính nghĩa nhằm phân hóa đối phương.',
        preferredSlugs: [
          'phat-tong-lo-bo-van-tuyen-ngon-chinh-nghia',
          'chien-dich-tap-kich-trai-co-van-1075',
          'tong-dan-va-luc-luong-tho-binh-bien-gioi',
        ],
        fallbackKeywords: ['Phạt Tống', 'Tông Đản', 'Cổ Vạn'],
      },
      {
        year: 1076,
        dateText: 'Đầu năm 1076',
        title: 'Trận công phá thành Ung Châu',
        description:
          'Sau 42 ngày đêm bao vây quyết liệt, quân Đại Việt hạ thành Ung Châu, phá hủy kho hậu cần chiến lược của nhà Tống rồi chủ động rút về phòng thủ.',
        preferredSlugs: [
          'tran-ha-thanh-ung-chau-1076',
          'to-giam-va-cuoc-thu-thanh-ung-chau',
        ],
        fallbackKeywords: ['Ung Châu', 'Tô Giàm'],
      },
      {
        year: 1076,
        endYear: 1077,
        dateText: 'Cuối 1076 – Đầu 1077',
        title: 'Quách Quỳ tiến quân và trận thủy chiến Vĩnh An',
        description:
          'Đại quân Tống vượt biên giới vào Đại Việt; tướng Lý Kế Nguyên chặn đứng thủy quân Tống tại Vĩnh An, phá vỡ kế hoạch phối hợp thủy – bộ.',
        preferredSlugs: [
          'quach-quy-trieu-tiet-va-luc-luong-vien-chinh-tong',
          'tran-thuy-chien-vinh-an-va-ly-ke-nguyen',
        ],
        fallbackKeywords: ['Quách Quỳ', 'Vĩnh An', 'Lý Kế Nguyên'],
      },
      {
        year: 1077,
        dateText: 'Đầu năm 1077',
        title: 'Phòng tuyến sông Như Nguyệt (sông Cầu)',
        description:
          'Lý Thường Kiệt đắp chiến lũy kiên cố ở bờ Nam sông Cầu, chặn đứng mũi tiến công chủ lực của quân Tống và bảo vệ kinh thành Thăng Long.',
        preferredSlugs: [
          'phong-tuyen-phong-thu-nam-song-cau-1077',
          'tran-chien-tren-song-nhu-nguyet-1077',
        ],
        fallbackKeywords: ['Như Nguyệt', 'sông Cầu'],
      },
      {
        year: 1077,
        dateText: 'Mùa xuân 1077',
        title: 'Chủ động giảng hòa kết thúc thắng lợi cuộc chiến',
        description:
          'Sau khi đánh thiệt hại nặng sinh lực địch, Lý Thường Kiệt chủ động mở đàm phán "dùng biện sĩ bàn hòa", giữ trọn vẹn lãnh thổ và sớm lập lại hòa bình.',
        preferredSlugs: ['dieu-dinh-hoa-nghi-song-nhu-nguyet-1077'],
        fallbackKeywords: ['hòa nghị', 'Như Nguyệt'],
      },
    ],
  },

  // 9. Triều đại nhà Trần
  {
    timelineSlug: 'trieu-dai-nha-tran',
    nodes: [
      {
        year: 1225,
        endYear: 1226,
        dateText: '1225 – 1226',
        title: 'Nhà Trần thành lập',
        description:
          'Dưới sự sắp đặt của Thái sư Trần Thủ Độ, Lý Chiêu Hoàng nhường ngôi cho Trần Cảnh (Trần Thái Tông), mở ra thời đại nhà Trần với hào khí Đông A.',
        preferredSlugs: [
          'nha-tran-thanh-lap-1226',
          'ly-chieu-hoang-nhuong-ngoi-cho-tran-canh',
          'thai-su-tran-thu-do',
        ],
        fallbackKeywords: ['Trần Cảnh', 'Trần Thủ Độ', 'Chiêu Hoàng'],
      },
      {
        year: 1226,
        endYear: 1230,
        dateText: '1226 – 1230',
        title: 'Chế độ Thái thượng hoàng, Ngụ binh ư nông và Quốc triều thông chế',
        description:
          'Nhà Trần hoàn thiện cơ chế đồng trị Thái thượng hoàng – Hoàng đế, ban hành bộ luật Quốc triều thông chế và duy trì chính sách quân dân kết hợp Ngụ binh ư nông.',
        preferredSlugs: [
          'che-do-thai-thuong-hoang-thoi-tran',
          'chinh-sach-ngu-binh-u-nong-va-binh-che-thoi-tran',
          'quoc-trieu-thong-che-va-luat-phap-thoi-tran',
        ],
        fallbackKeywords: ['Thái thượng hoàng', 'Ngụ binh ư nông'],
      },
      {
        year: 1242,
        dateText: '1242',
        title: 'Cải cách hành chính địa phương thành 12 lộ',
        description:
          'Triều đình chia cả nước thành 12 lộ với các chức An phủ sứ, đồng thời chuẩn hóa tổ chức xã – hương từ cấp cơ sở.',
        preferredSlugs: [
          'cai-cach-hanh-chinh-dia-phuong-nam-1242',
          'to-chuc-hanh-chinh-cap-lo-phu-chau-huyen-thoi-tran',
        ],
        fallbackKeywords: ['1242', 'lộ phủ'],
      },
      {
        year: 1253,
        dateText: '1253',
        title: 'Lập Quốc học viện và Giảng Võ đường',
        description:
          'Nhà Trần đẩy mạnh đào tạo cả văn lẫn võ, thành lập Giảng Võ đường để huấn luyện tướng lĩnh tinh nhuệ chuẩn bị ứng phó ngoại xâm.',
        preferredSlugs: [
          'giang-vo-duong-truong-dao-tao-tuong-linh-quan-su-dau-tien',
          'quoc-tu-vien-va-su-khoi-dau-cua-quoc-tu-giam-thoi-tran',
        ],
        fallbackKeywords: ['Giảng Võ đường', 'Quốc tử viện'],
      },
      {
        year: 1306,
        dateText: '1306',
        title: 'Hôn nhân Huyền Trân công chúa và hai châu Ô, Lý',
        description:
          'Qua cuộc bang giao hòa hiếu với vua Champa Chế Mân, Đại Việt tiếp nhận hai châu Ô, Lý, mở rộng vững chắc cương vực về phía Nam.',
        preferredSlugs: ['hon-nhan-huyen-tran-cong-chua-va-dat-o-ly'],
        fallbackKeywords: ['Huyền Trân', 'Ô, Lý'],
      },
      {
        year: 1350,
        endYear: 1390,
        dateText: 'Nửa cuối thế kỷ XIV',
        title: 'Khủng hoảng cuối thời Trần và chiến tranh Việt – Chiêm',
        description:
          'Kinh tế – xã hội suy thoái, triều đình liên tiếp gặp biến động cung đình cùng các đợt tấn công khốc liệt của vua Champa Chế Bồng Nga.',
        preferredSlugs: [
          'khung-hoang-xa-hoi-dai-viet-cuoi-the-ky-xiv',
          'xung-dot-viet-chiem-va-cuoc-tan-cong-cua-che-bong-nga',
        ],
        fallbackKeywords: ['Chế Bồng Nga', 'cuối thế kỷ XIV'],
      },
    ],
  },

  // 10. Ba lần kháng chiến chống Nguyên – Mông
  {
    timelineSlug: 'ba-lan-khang-chien-chong-nguyen-mong',
    nodes: [
      {
        year: 1258,
        dateText: 'Đầu năm 1258',
        title: 'Kháng chiến lần 1: Bình Lệ Nguyên và Đông Bộ Đầu',
        description:
          'Trước sức mạnh kỵ binh Mông Cổ của Ngột Lương Hợp Thai, nhà Trần chủ động thực hiện kế "vườn không nhà trống", rút khỏi Thăng Long rồi phản công thắng lợi tại Đông Bộ Đầu.',
        preferredSlugs: [
          'chien-dich-ngot-luong-hop-thai-va-tran-binh-le-nguyen-1258',
          'tran-dong-bo-dau-va-giai-phong-thang-long-1258',
        ],
        fallbackKeywords: ['Bình Lệ Nguyên', 'Đông Bộ Đầu'],
      },
      {
        year: 1267,
        endYear: 1281,
        dateText: '1267 – 1281',
        title: 'Đấu tranh ngoại giao kiên quyết chống yêu sách nhà Nguyên',
        description:
          'Triều Trần khước từ yêu sách "Sáu điều" của Hốt Tất Liệt và kiên cường phản đối việc sứ thần Sài Xuân áp đặt chính quyền bù nhìn Trần Di Ái.',
        preferredSlugs: [
          'yeu-sach-sau-dieu-cua-hot-tat-liet-1267',
          'tran-di-ai-va-su-kien-lap-vua-bu-nhin-1281',
        ],
        fallbackKeywords: ['Hốt Tất Liệt', 'Trần Di Ái'],
      },
      {
        year: 1282,
        endYear: 1284,
        dateText: '1282 – 1284',
        title: 'Hội nghị Bình Than và Hội nghị Diên Hồng',
        description:
          'Vương hầu, tướng lĩnh bàn kế đánh giặc ở Bình Than (1282); các bô lão cả nước đồng thanh hô "Đánh!" tại Diên Hồng (1284), quy tụ sức mạnh toàn dân.',
        preferredSlugs: [
          'hoi-nghi-binh-than-va-dien-hong',
          'duyet-binh-dong-bo-dau-va-bo-tri-phong-thu-1284',
        ],
        fallbackKeywords: ['Bình Than', 'Diên Hồng'],
      },
      {
        year: 1285,
        dateText: 'Mùa xuân – hè 1285',
        title: 'Kháng chiến lần 2: Hàm Tử, Chương Dương và Tây Kết',
        description:
          'Dưới sự tổng chỉ huy của Hưng Đạo Vương Trần Quốc Tuấn, quân dân Đại Việt phản công toàn diện, đập tan gọng kìm của Thoát Hoan và Toa Đô.',
        preferredSlugs: [
          'chien-thang-ham-tu-chuong-duong-tay-ket-1285',
          'tran-binh-trong-va-khi-tiet-anh-hung-song-thien-mac',
          'tran-hung-dao-tran-quoc-tuan',
        ],
        fallbackKeywords: ['Hàm Tử', 'Chương Dương', 'Trần Bình Trọng'],
      },
      {
        year: 1288,
        dateText: 'Đầu năm 1288',
        title: 'Chiến thắng Vân Đồn tiêu diệt đoàn thuyền lương',
        description:
          'Nhân Huệ vương Trần Khánh Dư phục kích tại Vân Đồn, đánh đắm và thu giữ toàn bộ thuyền lương của Trương Văn Hổ, đẩy quân Nguyên vào cảnh tuyệt lương.',
        preferredSlugs: [
          'tran-khanh-du-va-chien-thang-van-don-diet-thuyen-luong-1288',
          'tran-van-don-va-chien-cong-tieu-diet-doan-thuyen-luong-truong-van-ho',
        ],
        fallbackKeywords: ['Vân Đồn', 'Trần Khánh Dư'],
      },
      {
        year: 1288,
        dateText: 'Tháng 4/1288',
        title: 'Đại thắng sông Bạch Đằng năm 1288',
        description:
          'Trận địa cọc gỗ chiến lược trên sông Bạch Đằng do Trần Quốc Tuấn bố trí đã tiêu diệt hoàn toàn thủy quân Ô Mã Nhi, chấm dứt vĩnh viễn mộng xâm lăng của đế quốc Nguyên – Mông.',
        preferredSlugs: [
          'dai-thang-song-bach-dang-nam-1288',
          'tran-quoc-tuan-va-ke-hoach-bai-coc-song-bach-dang-1288',
        ],
        fallbackKeywords: ['Bạch Đằng 1288', 'Ô Mã Nhi'],
      },
    ],
  },

  // 11. Văn hóa – xã hội thời Trần
  {
    timelineSlug: 'van-hoa-xa-hoi-thoi-tran',
    nodes: [
      {
        year: 1247,
        dateText: '1247',
        title: 'Khoa thi Tam khôi đầu tiên và Trạng nguyên Nguyễn Hiền',
        description:
          'Triều Trần đặt danh hiệu Tam khôi (Trạng nguyên, Bảng nhãn, Thám hoa), đánh dấu bước phát triển rực rỡ của giáo dục và khoa cử Nho học.',
        preferredSlugs: [
          'khoa-thi-dinh-mao-1247-va-che-do-tam-khoi',
          'nguyen-hien-trang-nguyen-nho-tuoi-nhat',
        ],
        fallbackKeywords: ['Tam khôi', 'Nguyễn Hiền'],
      },
      {
        year: 1248,
        dateText: '1248',
        title: 'Chính sách trị thủy và đê quai vạc Đinh Nhĩ',
        description:
          'Triều đình đặt chức Hà đê sứ và đắp hệ thống đê quai vạc từ đầu nguồn ra biển nhằm trị thủy sông Hồng và bảo vệ sản xuất nông nghiệp.',
        preferredSlugs: ['chinh-sach-tri-thuy-va-he-thong-de-dinh-nhi'],
        fallbackKeywords: ['Đinh Nhĩ', 'trị thủy'],
      },
      {
        year: 1272,
        dateText: '1272',
        title: 'Đại Việt sử ký của Lê Văn Hưu',
        description:
          'Bộ quốc sử đầu tiên của Việt Nam được hoàn thành gồm 30 quyển, khẳng định ý thức lịch sử độc lập và ngang hàng của dân tộc.',
        preferredSlugs: [
          'dai-viet-su-ky-le-van-huu',
          'le-van-huu-va-su-menh-bien-soan-dai-viet-su-ky',
        ],
        fallbackKeywords: ['Lê Văn Hưu', 'Đại Việt sử ký'],
      },
      {
        year: 1299,
        dateText: '1299',
        title: 'Phật hoàng Trần Nhân Tông khai sáng Thiền phái Trúc Lâm',
        description:
          'Dòng thiền nhập thế mang đậm bản sắc Việt Nam hình thành tại Yên Tử, gắn kết hài hòa giữa đạo và đời.',
        preferredSlugs: [
          'thien-phai-truc-lam-yen-tu-va-vua-to-tran-nhan-tong',
          'thap-pho-minh-nam-dinh-kien-truc-phat-giao-thoi-tran',
        ],
        fallbackKeywords: ['Trúc Lâm', 'Trần Nhân Tông'],
      },
      {
        year: 1304,
        dateText: '1300 – 1330',
        title: 'Chu Văn An, Mạc Đĩnh Chi và sự hưng thịnh Nho học – thủ công',
        description:
          'Những bậc danh nho như Mạc Đĩnh Chi, Chu Văn An cùng làng gốm Bát Tràng góp phần tạo nên diện mạo văn hóa và thủ công nghiệp đặc sắc thời Trần.',
        preferredSlugs: [
          'chu-van-an-va-truong-tu-huynh-cung',
          'mac-dinh-chi-va-su-menh-luong-quoc-trang-nguyen',
          'lang-gom-bat-trang-thoi-tran',
        ],
        fallbackKeywords: ['Chu Văn An', 'Mạc Đĩnh Chi', 'Bát Tràng'],
      },
      {
        year: 1330,
        endYear: 1397,
        dateText: '1330 – 1397',
        title: 'Y học Tuệ Tĩnh và lịch pháp Đặng Lộ',
        description:
          'Danh y Tuệ Tĩnh đặt nền móng y học cổ truyền với phương châm "Nam dược trị Nam nhân", trong khi Đặng Lộ cải cách lịch pháp Hiệp kỷ.',
        preferredSlugs: [
          'tue-tinh-nam-duoc-than-hieu',
          'dang-lo-va-lich-hiep-ky-thoi-tran',
        ],
        fallbackKeywords: ['Tuệ Tĩnh', 'Đặng Lộ'],
      },
    ],
  },

  // 12. Vương quốc Champa thế kỷ X – XIV
  {
    timelineSlug: 'vuong-quoc-champa-x-xiv',
    nodes: [
      {
        year: 900,
        endYear: 982,
        dateText: 'Thế kỷ X',
        title: 'Vương triều Indrapura và đỉnh cao nghệ thuật Đồng Dương',
        description:
          'Phật giáo Đại thừa phát triển rực rỡ với tượng Phật Đồng Dương và nghệ thuật điêu khắc Trà Kiệu nổi tiếng vùng Đông Nam Á.',
        preferredSlugs: [
          'vuong-trieu-indrapura-dong-duong',
          'tuong-phat-dong-duong-dong',
          'vu-nu-tra-kieu-va-nghe-thuat-apsara',
        ],
        fallbackKeywords: ['Đồng Dương', 'Trà Kiệu'],
      },
      {
        year: 1000,
        endYear: 1081,
        dateText: 'Thế kỷ XI',
        title: 'Dời đô về Vijaya (Đồ Bàn) và công cuộc tái thiết của Harivarman IV',
        description:
          'Trước biến động phía Bắc, Champa dời kinh đô vào vùng Bình Định; vua Harivarman IV thống nhất hai thị tộc Dừa – Cau và tái thiết vương quốc.',
        preferredSlugs: [
          'vương-trieu-vijaya-champa',
          'harivarman-iv-va-su-hoa-hop-thi-toc',
        ],
        fallbackKeywords: ['Vijaya', 'Harivarman IV'],
      },
      {
        year: 1104,
        endYear: 1150,
        dateText: '1104 – 1150',
        title: 'Xung đột biên giới Đại Việt và đế quốc Chân Lạp',
        description:
          'Sau chiến dịch của Lý Thường Kiệt (1104), Champa bước vào thế kỷ chiến tranh giằng co kéo dài với đế quốc Angkor (Chân Lạp).',
        preferredSlugs: [
          'chien-dich-phat-chiem-ly-thuong-kiet-1104',
          'chien-tranh-champa-chan-lap-the-ky-xii',
        ],
        fallbackKeywords: ['Chân Lạp', '1104'],
      },
      {
        year: 1177,
        dateText: '1177',
        title: 'Thủy quân Champa bất ngờ tấn công kinh đô Angkor',
        description:
          'Bằng cuộc đột kích đường thủy táo bạo ngược sông Mê Kông, thủy quân Champa đánh chiếm Angkor, tạo bước ngoặt lớn trong lịch sử Đông Nam Á lục địa.',
        preferredSlugs: ['cuoc-tan-cong-kinh-do-angkor-cua-thuy-quan-champa-1177'],
        fallbackKeywords: ['Angkor', '1177'],
      },
      {
        year: 1203,
        endYear: 1220,
        dateText: '1203 – 1220',
        title: 'Giai đoạn Champa bị sáp nhập vào Chân Lạp',
        description:
          'Vua Angkor Jayavarman VII phản công và đặt Champa dưới quyền kiểm soát trực tiếp suốt gần hai thập niên trước khi người Chăm giành lại tự chủ.',
        preferredSlugs: ['champa-le-thuoc-chan-lap-1203-1220'],
        fallbackKeywords: ['lệ thuộc Chân Lạp', '1203'],
      },
      {
        year: 1283,
        dateText: '1283',
        title: 'Champa kiên cường kháng chiến chống quân Nguyên',
        description:
          'Dưới sự lãnh đạo của vua Indravarman IV và chiến thuật du kích tại Nha Hầu, quân dân Champa làm hao mòn nặng đạo quân xâm lược của Toa Đô.',
        preferredSlugs: [
          'cuoc-khang-chien-chong-quan-nguyen-cua-vuong-quoc-champa-1283',
          'chien-luy-nha-hau-va-chien-thuat-du-kich-cua-quan-dan-chiem-thanh',
        ],
        fallbackKeywords: ['chống quân Nguyên', '1283', 'Nha Hầu'],
      },
    ],
  },

  // 13. Nhà Hồ (1400 – 1407)
  {
    timelineSlug: 'nha-ho',
    nodes: [
      {
        year: 1396,
        dateText: '1396',
        title: 'Phát hành tiền giấy Thông bảo hội sao',
        description:
          'Hồ Quý Ly cho lưu hành tiền giấy đầu tiên trong lịch sử Việt Nam nhằm thu hồi tiền đồng và kiểm soát tài chính quốc gia.',
        preferredSlugs: [
          'tien-giay-thong-bao-hoi-sao',
          'cai-cach-giao-duc-khoa-cu-ho-quy-ly',
        ],
        fallbackKeywords: ['Thông bảo hội sao', 'tiền giấy'],
      },
      {
        year: 1397,
        dateText: '1397',
        title: 'Xây dựng thành Tây Đô (thành Nhà Hồ)',
        description:
          'Tòa thành đá kỳ vĩ tại Thanh Hóa được xây dựng thần tốc trong ba tháng để làm kinh đô mới và trung tâm phòng thủ chiến lược.',
        preferredSlugs: ['thanh-tay-do-thanh-nha-ho'],
        fallbackKeywords: ['Tây Đô', 'thành Nhà Hồ'],
      },
      {
        year: 1397,
        endYear: 1398,
        dateText: '1397 – 1398',
        title: 'Cải cách hạn điền và hành chính cuối thế kỷ XIV',
        description:
          'Chính sách hạn chế sở hữu ruộng đất của quý tộc Trần cùng cải tổ quan chế nhằm củng cố quyền lực trung ương trước khủng hoảng.',
        preferredSlugs: [
          'chinh-sach-han-dien-va-kiem-ke-ruong-dat',
          'cai-cach-hanh-chinh-ho-quy-ly',
        ],
        fallbackKeywords: ['hạn điền', 'Hồ Quý Ly'],
      },
      {
        year: 1400,
        dateText: '1400',
        title: 'Hồ Quý Ly lập nhà Hồ, đặt quốc hiệu Đại Ngu',
        description:
          'Vương triều Hồ chính thức thay thế nhà Trần, tiếp tục đẩy mạnh phép hạn gia nô (1401) và cải cách thuế ruộng, thuế đinh (1402).',
        preferredSlugs: [
          'ho-quy-ly-lap-nha-ho-1400',
          'trieu-ho',
          'phep-han-gia-no-trieu-ho',
        ],
        fallbackKeywords: ['Đại Ngu', 'nhà Hồ', 'Hồ Quý Ly'],
      },
      {
        year: 1405,
        endYear: 1406,
        dateText: '1405 – 1406',
        title: 'Súng Thần cơ của Hồ Nguyên Trừng và phòng tuyến Đa Bang',
        description:
          'Trước nguy cơ xâm lăng của nhà Minh, nhà Hồ đúc súng Thần cơ tiên tiến và xây dựng hệ thống thành Đa Bang dọc sông Hồng.',
        preferredSlugs: [
          'ho-nguyen-trung-va-sung-than-co',
          'cong-trinh-phong-thu-thanh-da-bang',
        ],
        fallbackKeywords: ['Hồ Nguyên Trừng', 'Thần cơ', 'Đa Bang'],
      },
      {
        year: 1406,
        endYear: 1407,
        dateText: '1406 – 1407',
        title: 'Kháng chiến chống Minh thất bại và nhà Hồ sụp đổ',
        description:
          'Quân Minh do Trương Phụ, Mộc Thạnh chỉ huy phá vỡ phòng tuyến Đa Bang rồi thắng tại Hàm Tử (1407), đặt nước ta dưới ách đô hộ thuộc Minh.',
        preferredSlugs: [
          'chien-dich-xam-luoc-dai-viet-cua-truong-phu-va-moc-thanh',
          'tran-that-thu-thanh-da-bang-1406',
          'tran-ham-tu-1407',
        ],
        fallbackKeywords: ['Trương Phụ', 'Hàm Tử 1407'],
      },
    ],
  },

  // 14. Khởi nghĩa Lam Sơn (giai đoạn mở đầu)
  {
    timelineSlug: 'khoi-nghia-lam-son',
    nodes: [
      {
        year: 1416,
        dateText: '1416',
        title: 'Hội thề Lũng Nhai',
        description:
          'Lê Lợi cùng 18 bậc hào kiệt làm lễ ăn thề kết nghĩa tại Lũng Nhai (Thanh Hóa), chuẩn bị lực lượng đứng lên cứu nước.',
        preferredSlugs: ['hoi-the-lung-nhai-1416'],
        fallbackKeywords: ['Lũng Nhai', '1416'],
      },
      {
        year: 1418,
        dateText: 'Mùa xuân 1418',
        title: 'Phát động khởi nghĩa Lam Sơn',
        description:
          'Ngày mùng 2 Tết Mậu Tuất, Lê Lợi xưng Bình Định vương dựng cờ khởi nghĩa tại Lam Sơn và giành chiến thắng đầu tay ở Lạc Thủy.',
        preferredSlugs: [
          'khoi-nghia-lam-son-va-nha-le-so-1418-1428',
          'dia-the-chien-luoc-lam-son-thanh-hoa',
          'tran-lac-thuy-1418',
        ],
        fallbackKeywords: ['Lam Sơn', 'Lê Lợi', 'Lạc Thủy'],
      },
      {
        year: 1418,
        dateText: '1418',
        title: 'Lê Lai liều mình cứu chúa ở núi Chí Linh',
        description:
          'Trong vòng vây ngặt nghèo của quân Minh tại Chí Linh, Lê Lai đổi áo bào ra trận hy sinh thân mình để Lê Lợi cùng bộ chỉ huy thoát hiểm.',
        preferredSlugs: ['le-lai-cuu-chua-chi-linh-son'],
        fallbackKeywords: ['Lê Lai', 'Chí Linh'],
      },
      {
        year: 1420,
        endYear: 1423,
        dateText: '1420 – 1423',
        title: 'Chiến thắng Quan Du và sách lược tạm hòa năm 1423',
        description:
          'Nghĩa quân đánh tập kích đồn Quan Du, Bồ Mộng – Thi Lang rồi tạm hòa hoãn năm 1423 để củng cố lương thực và lực lượng.',
        preferredSlugs: [
          'tran-quan-du-1420',
          'tran-bo-mong-thi-lang-1420',
          'sach-luoc-tra-hang-nam-1423',
        ],
        fallbackKeywords: ['Quan Du', 'trá hàng 1423'],
      },
      {
        year: 1424,
        dateText: '1424',
        title: 'Kế hoạch Nguyễn Chích tiến vào Nghệ An',
        description:
          'Nghe theo hiến kế của Nguyễn Chích, nghĩa quân phá đồn Đa Căng, thắng lớn ở Khả Lưu – Bồ Ải và giải phóng vùng đất chiến lược Nghệ An.',
        preferredSlugs: [
          'ke-hoach-tien-quan-vao-nghe-an-nguyen-chich',
          'tran-da-cang-1424',
          'tran-kha-luu-bo-ai-1424',
        ],
        fallbackKeywords: ['Nguyễn Chích', 'Khả Lưu'],
      },
      {
        year: 1428,
        dateText: '1428',
        title: 'Toàn thắng và Lê Lợi sáng lập triều Lê sơ',
        description:
          'Sau khi đánh bại hoàn toàn quân Minh, Lê Lợi lên ngôi hoàng đế tại Đông Kinh, khôi phục quốc hiệu Đại Việt và mở ra vương triều Lê sơ.',
        preferredSlugs: [
          'le-loi-va-su-nghiep-giai-phong-dat-nuoc',
          'khoi-nghia-lam-son-va-nha-le-so-1418-1428',
        ],
        fallbackKeywords: ['Lê Thái Tổ', 'Lê Lợi'],
      },
    ],
  },

  // 15. Kháng chiến chống Minh & Toàn thắng Lam Sơn
  {
    timelineSlug: 'khang-chien-chong-minh-lam-son',
    nodes: [
      {
        year: 1407,
        endYear: 1409,
        dateText: '1407 – 1409',
        title: 'Nhà Hậu Trần và chiến thắng Bô Cô (1408)',
        description:
          'Giản Định Đế Trần Ngỗi cùng Đặng Tất dựng cờ trung hưng, lập nên chiến thắng vang dội tại Bô Cô nhưng rồi sớm rơi vào nội bộ bất hòa.',
        preferredSlugs: [
          'giandinh-de-tran-ngoi',
          'tran-bo-co-1408',
          'trung-quang-de-tran-quy-khoang',
        ],
        fallbackKeywords: ['Hậu Trần', 'Bô Cô'],
      },
      {
        year: 1414,
        endYear: 1418,
        dateText: '1414 – 1418',
        title: 'Ách đồng hóa và hủy diệt văn hóa của nhà Minh',
        description:
          'Chính quyền Tam ty thu thuế nặng, cưỡng bức lao dịch và thi hành lệnh tịch thu, tiêu hủy sách vở cổ học Đại Việt năm 1418.',
        preferredSlugs: [
          'chu-truong-huy-diet-van-hoa-dai-viet-cua-nha-minh',
          'vu-tich-thu-va-tieu-huy-sach-vo-dai-viet-nam-1418',
        ],
        fallbackKeywords: ['hủy diệt văn hóa', 'Tam ty'],
      },
      {
        year: 1425,
        dateText: '1425',
        title: 'Giải phóng Tân Bình và Thuận Hóa',
        description:
          'Trần Nguyên Hãn chỉ huy cánh quân tiến sâu vào phía Nam, giải phóng Tân Bình và Thuận Hóa, mở rộng hậu phương vững chắc cho nghĩa quân.',
        preferredSlugs: ['tran-nguyen-han-giai-phong-tan-binh-thuan-hoa'],
        fallbackKeywords: ['Trần Nguyên Hãn', 'Thuận Hóa'],
      },
      {
        year: 1426,
        dateText: 'Tháng 11/1426',
        title: 'Đại thắng Tốt Động – Chúc Động',
        description:
          'Bằng trận địa mai phục thần kỳ, nghĩa quân Lam Sơn tiêu diệt hơn 5 vạn quân Vương Thông, đẩy quân Minh vào thế cố thủ trong thành Đông Quan.',
        preferredSlugs: ['tran-tot-dong-chuc-dong'],
        fallbackKeywords: ['Tốt Động', 'Chúc Động'],
      },
      {
        year: 1427,
        dateText: 'Tháng 10 – 12/1427',
        title: 'Chi Lăng – Xương Giang và Hội thề Đông Quan',
        description:
          'Nghĩa quân tiêu diệt viện binh Liễu Thăng ở Chi Lăng – Xương Giang, buộc Vương Thông phải dự Hội thề Đông Quan rút toàn bộ quân về nước.',
        preferredSlugs: [
          'tran-chi-lang-xuong-giang-1427',
          'hoi-the-dong-quan-1427',
          'dinh-bo-de-va-chien-luoc-ngoai-giao-nguyen-trai',
        ],
        fallbackKeywords: ['Chi Lăng', 'Xương Giang', 'Đông Quan'],
      },
      {
        year: 1428,
        dateText: 'Đầu năm 1428',
        title: 'Bình Ngô đại cáo – Bản tuyên ngôn độc lập thứ hai',
        description:
          'Nguyễn Trãi thay lời Lê Lợi công bố Đại cáo bình Ngô, tổng kết toàn thắng vẻ vang và khẳng định chủ quyền bất khả xâm phạm của Đại Việt.',
        preferredSlugs: ['dai-cao-binh-ngo-tac-pham'],
        fallbackKeywords: ['Đại cáo bình Ngô', 'Nguyễn Trãi'],
      },
    ],
  },

  // 16. Thể chế, kinh tế, văn hóa thời Lê sơ
  {
    timelineSlug: 'the-che-kinh-te-van-hoa-le-so',
    nodes: [
      {
        year: 1429,
        endYear: 1435,
        dateText: '1429 – 1435',
        title: 'Chính sách Quân điền và tác phẩm Dư địa chí',
        description:
          'Nhà Lê sơ phân chia ruộng công theo phép quân điền để phục hồi nông nghiệp, đồng thời Nguyễn Trãi hoàn thành Dư địa chí (1435) và Lam Sơn thực lục (1432).',
        preferredSlugs: [
          'che-do-quan-dien-thoi-le-so',
          'du-dia-chi-nguyen-trai',
          'lam-son-thuc-luc-khoi-nghia-lam-son',
        ],
        fallbackKeywords: ['quân điền', 'Dư địa chí'],
      },
      {
        year: 1442,
        dateText: '1442',
        title: 'Vụ án Lệ Chi viên và bi kịch Nguyễn Trãi',
        description:
          'Cái chết đột ngột của vua Lê Thái Tông tại Lệ Chi viên dẫn đến vụ án oan tru di tam tộc đại công thần Nguyễn Trãi – nỗi đau lớn của lịch sử trung đại.',
        preferredSlugs: ['vu-an-le-chi-vien-1442'],
        fallbackKeywords: ['Lệ Chi viên', 'Nguyễn Trãi'],
      },
      {
        year: 1466,
        endYear: 1471,
        dateText: '1466 – 1471',
        title: 'Cải cách hành chính 13 đạo thừa tuyên thời Lê Thánh Tông',
        description:
          'Lê Thánh Tông hoàn thiện mô hình quân chủ chuyên chế tập quyền với Lục bộ, Lục khoa ở trung ương và 13 đạo thừa tuyên ở địa phương.',
        preferredSlugs: [
          'le-thanh-tong-va-cai-cach-hong-duc',
          'thiet-lap-muoi-ba-dao-thua-tuyen-1466-1471',
          'du-hieu-dinh-quan-che-1471',
        ],
        fallbackKeywords: ['Lê Thánh Tông', '13 đạo thừa tuyên'],
      },
      {
        year: 1479,
        endYear: 1484,
        dateText: '1479 – 1484',
        title: 'Đại Việt sử ký toàn thư, Bộ luật Hồng Đức và văn bia Tiến sĩ',
        description:
          'Ngô Sĩ Liên soạn quốc sử (1479), triều đình ban hành Quốc triều hình luật (Hồng Đức, 1483) và dựng bia Tiến sĩ Văn Miếu với tư tưởng "Hiền tài là nguyên khí quốc gia".',
        preferredSlugs: [
          'bo-luat-hong-duc-quoc-trieu-hinh-luat',
          'dai-viet-su-ky-toan-thu-ngo-si-lien',
          'than-nhan-trung-va-tu-tuong-hien-tai-nguyen-khi-quoc-gia',
        ],
        fallbackKeywords: ['Hồng Đức', 'Ngô Sĩ Liên', 'Thân Nhân Trung'],
      },
      {
        year: 1495,
        endYear: 1500,
        dateText: 'Cuối thế kỷ XV',
        title: 'Hội Tao Đàn và đỉnh cao gốm Bát Tràng – Chu Đậu',
        description:
          'Văn học cung đình thăng hoa cùng Hội Tao Đàn, trong khi thủ công nghiệp gốm sứ Bát Tràng, Chu Đậu xuất khẩu mạnh sang Đông Nam Á và Nhật Bản.',
        preferredSlugs: [
          'hoi-tao-dan-va-tao-dan-chu-soai-le-thanh-tong',
          'gom-bat-trang-the-ky-xv',
          'gom-chu-dau-the-ky-xv-xvi',
        ],
        fallbackKeywords: ['Tao Đàn', 'Bát Tràng', 'Chu Đậu'],
      },
      {
        year: 1505,
        endYear: 1516,
        dateText: '1505 – 1516',
        title: 'Suy thoái cuối Lê sơ và khởi nghĩa Trần Cảo',
        description:
          'Sự tàn bạo, xa xỉ dưới thời Lê Uy Mục, Lê Tương Dực cùng mất mùa đói kém thổi bùng các cuộc nổi dậy nông dân lớn như Trần Tuân và Trần Cảo.',
        preferredSlugs: [
          'le-uy-muc-va-su-hoanh-hanh-cua-ngoai-thich',
          'khoi-nghia-tran-cao-va-trieu-dai-thien-ung',
        ],
        fallbackKeywords: ['Lê Uy Mục', 'Trần Cảo'],
      },
    ],
  },

  // 17. Nhà Mạc & Nam – Bắc triều
  {
    timelineSlug: 'nha-mac-nam-bac-trieu',
    nodes: [
      {
        year: 1527,
        dateText: '1527',
        title: 'Mạc Đăng Dung lập nhà Mạc, mở đầu Nam – Bắc triều',
        description:
          'Lợi dụng sự suy tàn của nhà Lê sơ, Mạc Đăng Dung giành ngôi lập nên vương triều Mạc đóng đô ở Thăng Long và xây Dương Kinh (Hải Phòng).',
        preferredSlugs: [
          'mac-dang-dung-lap-nha-mac-nam-bac-trieu-1527',
          'mac-dang-dung-va-su-thiet-lap-trieu-mac',
        ],
        fallbackKeywords: ['Mạc Đăng Dung', 'nhà Mạc'],
      },
      {
        year: 1529,
        endYear: 1540,
        dateText: '1529 – 1540',
        title: 'Khoa cử Bắc triều và sự kiện ải Nam Quan năm 1540',
        description:
          'Triều Mạc chú trọng mở rộng khoa cử, phát triển thủ công nghiệp nhưng chịu áp lực quân sự lớn từ phương Bắc dẫn tới việc Mạc Đăng Dung giảng hòa tại Nam Quan (1540).',
        preferredSlugs: [
          'giao-duc-khoa-cu-bac-trieu-nha-mac',
          'mac-dang-dung-dau-hang-nha-minh-tai-nam-quan',
        ],
        fallbackKeywords: ['Nam Quan', 'khoa cử Bắc triều'],
      },
      {
        year: 1535,
        endYear: 1585,
        dateText: 'Thế kỷ XVI',
        title: 'Trạng Trình Nguyễn Bỉnh Khiêm – bậc trí giả thời loạn',
        description:
          'Đỗ Trạng nguyên triều Mạc (1535), Nguyễn Bỉnh Khiêm lui về ẩn dật tại Bạch Vân am và đưa ra nhiều lời khuyên lịch sử cho cả Mạc, Trịnh và Nguyễn.',
        preferredSlugs: [
          'nguyen-binh-khiem-trinh-quoc-cong',
          'tu-tuong-triet-hoc-ly-hoc-nguyen-binh-khiem',
        ],
        fallbackKeywords: ['Nguyễn Bỉnh Khiêm', 'Trạng Trình'],
      },
      {
        year: 1562,
        endYear: 1589,
        dateText: '1562 – 1589',
        title: 'Nội chiến kéo dài và trận Tam Điệp (1589)',
        description:
          'Dưới thời Mạc Mậu Hợp, nhà Mạc suy yếu dần trước các chiến dịch Bắc tiến dồn dập của quân Nam triều do Trịnh Tùng chỉ huy.',
        preferredSlugs: [
          'mac-mau-hop',
          'binh-an-vuong-trinh-tung',
          'tran-tam-diep-1589',
        ],
        fallbackKeywords: ['Mạc Mậu Hợp', 'Trịnh Tùng', 'Tam Điệp'],
      },
      {
        year: 1592,
        dateText: '1592',
        title: 'Quân Nam triều chiếm lại Thăng Long',
        description:
          'Sau chiến thắng tại Thanh Lâm và trận công phá Thăng Long năm 1592, nhà Mạc rút lên cát cứ tại Cao Bằng, chấm dứt cục diện Nam – Bắc triều.',
        preferredSlugs: [
          'tran-thang-long-1592',
          'tran-thanh-lam-1592-cuoc-doi-dau-giua-trinh-tung-va-mac-kinh-chi',
        ],
        fallbackKeywords: ['Thăng Long 1592', 'Thanh Lâm'],
      },
      {
        year: 1593,
        dateText: '1593',
        title: 'Tái thiết cung điện Thăng Long thời Lê Trung hưng',
        description:
          'Vua Lê Thế Tông cùng chúa Trịnh Tùng trở về Thăng Long tái thiết kinh đô, mở đầu thời kỳ vua Lê – chúa Trịnh ở Đàng Ngoài.',
        preferredSlugs: ['bui-khac-nhat'],
        fallbackKeywords: ['tái thiết Thăng Long', '1593'],
      },
    ],
  },

  // 18. Đàng Ngoài – Đàng Trong & Trịnh – Nguyễn phân tranh
  {
    timelineSlug: 'dang-ngoai-dang-trong',
    nodes: [
      {
        year: 1533,
        dateText: '1533',
        title: 'Nguyễn Kim lập Nam triều Lê Trung hưng',
        description:
          'Từ Sầm Châu (Lào), Nguyễn Kim tập hợp lực lượng phù Lê diệt Mạc, tạo tiền đề cho sự trỗi dậy của hai dòng họ Trịnh và Nguyễn.',
        preferredSlugs: ['nguyen-kim-va-cong-cuoc-khoi-phuc-co-do-nha-le'],
        fallbackKeywords: ['Nguyễn Kim', 'Lê Trung hưng'],
      },
      {
        year: 1558,
        endYear: 1572,
        dateText: '1558 – 1572',
        title: 'Nguyễn Hoàng vào trấn thủ Thuận Hóa',
        description:
          'Nghe lời khuyên "Hoành Sơn nhất đái", Nguyễn Hoàng xin vào Nam trấn thủ Thuận Hóa và đánh bại quân Mạc tại trận Lập Bạo (1572), đặt nền móng Đàng Trong.',
        preferredSlugs: [
          'nguyen-hoang-va-hanh-trinh-nam-tien-khoi-dau-co-nghiep',
          'tran-lap-bao-1572-chien-cong-bao-ve-thuan-hoa-cua-nguyen-hoang',
        ],
        fallbackKeywords: ['Nguyễn Hoàng', 'Thuận Hóa'],
      },
      {
        year: 1627,
        endYear: 1672,
        dateText: '1627 – 1672',
        title: 'Trịnh – Nguyễn phân tranh (7 lần giao chiến)',
        description:
          'Trong gần nửa thế kỷ với 7 cuộc giao chiến lớn dọc sông Gianh – lũy Thầy (Đào Duy Từ), không bên nào thắng thế nên lấy sông Gianh chia cắt Đàng Ngoài – Đàng Trong.',
        preferredSlugs: [
          'trinh-nguyen-phan-tranh-1627-1672',
          'noi-chien-trinh-nguyen-lan-thu-nhat-1627',
          'luy-truong-duc-phong-tuyen-dau-tien-cua-dao-duy-tu',
        ],
        fallbackKeywords: ['Trịnh – Nguyễn', 'lũy Trường Dục'],
      },
      {
        year: 1680,
        endYear: 1698,
        dateText: '1680 – 1698',
        title: 'Mạc Cửu khai phá Hà Tiên và lập phủ Gia Định',
        description:
          'Các chúa Nguyễn đẩy mạnh công cuộc khẩn hoang Nam Bộ; Nguyễn Hữu Cảnh vào kinh lược thiết lập phủ Gia Định năm 1698.',
        preferredSlugs: [
          'nguyen-huu-canh-kinh-luoc-nam-bo-va-thiet-lap-gia-dinh-1698',
          'mac-cuu-va-lich-su-khai-pha-vung-dat-ha-tien',
        ],
        fallbackKeywords: ['Nguyễn Hữu Cảnh', 'Gia Định', 'Mạc Cửu'],
      },
      {
        year: 1700,
        endYear: 1744,
        dateText: 'Đầu thế kỷ XVIII – 1744',
        title: 'Đội Hoàng Sa – Bắc Hải và thủ phủ Phú Xuân',
        description:
          'Chúa Nguyễn duy trì đội Hoàng Sa, Bắc Hải thực thi chủ quyền biển đảo và định đô chính thức tại Phú Xuân (Huế) cùng những cải tổ của chúa Trịnh Cương ở Bắc Hà.',
        preferredSlugs: [
          'doi-hoang-sa-va-doi-bac-hai-thoi-cac-chua-nguyen',
          'lich-su-di-doi-thu-phu-cua-cac-chua-nguyen',
        ],
        fallbackKeywords: ['Hoàng Sa', 'Phú Xuân'],
      },
      {
        year: 1765,
        endYear: 1784,
        dateText: '1765 – 1784',
        title: 'Khủng hoảng cả Đàng Trong lẫn Đàng Ngoài',
        description:
          'Sự lộng quyền của Trương Phúc Loan ở Phú Xuân và nạn kiêu binh, ăn chơi xa xỉ trong phủ chúa Trịnh đẩy cả hai miền vào cuộc khủng hoảng sâu sắc.',
        preferredSlugs: [
          'quoc-pho-truong-phuc-loan-va-su-suy-vong-cua-dang-trong',
          'cuoc-binh-bien-giap-thin-1784-va-su-bat-luc-cua-trinh-khai',
        ],
        fallbackKeywords: ['Trương Phúc Loan', 'Giáp Thìn 1784'],
      },
    ],
  },

  // 19. Kinh tế – văn hóa Đàng Trong – Đàng Ngoài
  {
    timelineSlug: 'kinh-te-van-hoa-dang-trong-dang-ngoai',
    nodes: [
      {
        year: 1600,
        endYear: 1700,
        dateText: 'Thế kỷ XVII',
        title: 'Thương cảng quốc tế Hội An sầm uất bậc nhất Đàng Trong',
        description:
          'Dưới chính sách mở cửa của các chúa Nguyễn, Hội An đón thương nhân Nhật Bản, Hoa Kiều, Bồ Đào Nha, Hà Lan buôn bán tơ lụa, đường cát, trầm hương.',
        preferredSlugs: [
          'do-thi-thuong-cang-quoc-te-hoi-an-thoi-chua-nguyen',
          'giao-thuong-viet-nhat-va-pho-nhat-ban-tai-hoi-an',
        ],
        fallbackKeywords: ['Hội An', 'Đàng Trong'],
      },
      {
        year: 1600,
        endYear: 1750,
        dateText: 'Thế kỷ XVII – XVIII',
        title: 'Thăng Long – Kẻ Chợ và Phố Hiến ở Đàng Ngoài',
        description:
          '"Thứ nhất Kinh Kỳ, thứ nhì Phố Hiến": mạng lưới thương điếm Hà Lan, Anh và các làng nghề Bát Tràng, Vạn Phúc tạo nên diện mạo đô thị thịnh đạt.',
        preferredSlugs: [
          'he-thong-do-thi-co-thang-long-ke-cho-va-pho-hien-ben-song-hong',
          'thuong-cang-pho-hien-do-hoi-thu-hai-cua-dang-ngoai',
        ],
        fallbackKeywords: ['Phố Hiến', 'Kẻ Chợ'],
      },
      {
        year: 1621,
        endYear: 1651,
        dateText: '1621 – 1651',
        title: 'Quá trình Latinh hóa tiếng Việt và sự ra đời chữ Quốc ngữ',
        description:
          'Cùng với hoạt động truyền giáo của các linh mục phương Tây và Alexandre de Rhodes, chữ Quốc ngữ dần hình thành bằng mẫu tự Latinh.',
        preferredSlugs: [
          'qua-trinh-la-tinh-hoa-tieng-viet-va-chu-quoc-ngu',
          'alexandre-de-rhodes-va-giao-hoi-dang-ngoai',
        ],
        fallbackKeywords: ['chữ Quốc ngữ', 'Alexandre de Rhodes'],
      },
      {
        year: 1632,
        endYear: 1656,
        dateText: '1632 – 1656',
        title: 'Kiệt tác kiến trúc gỗ chùa Keo và điêu khắc chùa Bút Tháp',
        description:
          'Nghệ thuật điêu khắc gỗ thế kỷ XVII đạt đỉnh cao với gác chuông chùa Keo (1632) và pho tượng Quan Âm thiên thủ thiên nhãn chùa Bút Tháp (1656).',
        preferredSlugs: [
          'chua-keo-thai-binh-kiet-tac-kien-truc-go',
          'pho-tuong-quan-am-thien-thu-thien-nhan-chua-but-thap',
        ],
        fallbackKeywords: ['chùa Keo', 'Bút Tháp'],
      },
      {
        year: 1701,
        endYear: 1780,
        dateText: 'Thế kỷ XVIII',
        title: 'Truyện Nôm khuyết danh và ký sự chữ Hán',
        description:
          'Văn học Nôm nở rộ với tinh thần nhân đạo sâu sắc, song hành cùng dòng ký sự, tùy bút và khảo cứu bác học của các nho sĩ.',
        preferredSlugs: [
          'truyen-nom-khuyet-danh-the-ky-xviii-va-gia-tri-nhan-van',
          'tac-pham-sai-vai-nguyen-cu-trinh',
        ],
        fallbackKeywords: ['truyện Nôm', 'Sãi Vãi'],
      },
      {
        year: 1794,
        dateText: '1794',
        title: 'Quần thể tượng 18 vị La Hán chùa Tây Phương',
        description:
          'Điêu khắc dân gian và Phật giáo thế kỷ XVIII thăng hoa qua hệ thống tượng Tuyết Sơn và 18 vị La Hán giàu cảm xúc hiện thực tại chùa Tây Phương.',
        preferredSlugs: [
          'chua-tay-phuong-va-nghe-thuat-dieu-khac-cuoi-the-ky-xviii',
          'tuong-tuyet-son-va-18-vi-la-han-chua-tay-phuong',
        ],
        fallbackKeywords: ['Tây Phương', 'La Hán'],
      },
    ],
  },

  // 20. Nhà Tây Sơn & Quang Trung
  {
    timelineSlug: 'nha-tay-son',
    nodes: [
      {
        year: 1771,
        endYear: 1777,
        dateText: '1771 – 1777',
        title: 'Khởi nghĩa Tây Sơn bùng nổ và lật đổ chúa Nguyễn',
        description:
          'Ba anh em Nguyễn Nhạc, Nguyễn Huệ, Nguyễn Lữ dựng cờ từ Tây Sơn thượng đạo (Bình Định), hạ thành Quy Nhơn rồi đánh chiếm Gia Định làm sụp đổ chính quyền chúa Nguyễn.',
        preferredSlugs: [
          'khoi-nghia-tay-son-va-quang-trung-1771-1788',
          'tay-son-thuong-dao-va-tay-son-ha-dao',
          'nguyen-hue-tan-cong-gia-dinh-lan-thu-hai-1777',
        ],
        fallbackKeywords: ['Tây Sơn', 'Quy Nhơn'],
      },
      {
        year: 1785,
        dateText: 'Tháng 1/1785',
        title: 'Đại chiến Rạch Gầm – Xoài Mút đại phá quân Xiêm',
        description:
          'Nguyễn Huệ bày trận mai phục lợi hại trên khúc sông Tiền, tiêu diệt gọn gần 5 vạn quân Xiêm chỉ trong một ngày.',
        preferredSlugs: ['tran-rach-gam-xoai-mut-1785'],
        fallbackKeywords: ['Rạch Gầm', 'Xoài Mút'],
      },
      {
        year: 1786,
        dateText: '1786',
        title: 'Tây Sơn ra Bắc lật đổ họ Trịnh',
        description:
          'Với khẩu hiệu "Phù Lê diệt Trịnh", Nguyễn Huệ nhanh chóng tiến quân hạ Thăng Long, mở đường bước đầu xóa bỏ chia cắt Đàng Ngoài – Đàng Trong.',
        preferredSlugs: [
          'hich-tay-son-va-loi-keu-goi-phu-le-diet-trinh',
          'chieu-nhat-thong-dat-nuoc-1786',
        ],
        fallbackKeywords: ['phù Lê diệt Trịnh', '1786'],
      },
      {
        year: 1788,
        dateText: 'Tháng 12/1788',
        title: 'Nguyễn Huệ lên ngôi Hoàng đế Quang Trung tại núi Bân',
        description:
          'Trước họa 29 vạn quân Thanh tràn vào Bắc Hà, Nguyễn Huệ làm lễ lên ngôi tại Phú Xuân và thần tốc hành quân ra Bắc tuyển thêm binh lực.',
        preferredSlugs: [
          'quang-trung-len-ngoi-tai-ban-son-1788',
          'khoi-nghia-tay-son-va-quang-trung-1771-1788',
        ],
        fallbackKeywords: ['núi Bân', 'Quang Trung'],
      },
      {
        year: 1789,
        dateText: 'Tết Kỷ Dậu (1789)',
        title: 'Đại phá quân Thanh tại Ngọc Hồi – Đống Đa',
        description:
          'Trong vòng 5 ngày Tết, Quang Trung cùng 5 đạo quân đánh tan hệ thống đồn Hà Hồi, Ngọc Hồi, Khương Thượng – Đống Đa, quét sạch quân Thanh khỏi Thăng Long.',
        preferredSlugs: [
          'tran-ngoc-hoi-va-dam-muc-1789',
          'tran-khuong-thuong-dong-da-1789',
        ],
        fallbackKeywords: ['Ngọc Hồi', 'Đống Đa'],
      },
      {
        year: 1789,
        endYear: 1792,
        dateText: '1789 – 1792',
        title: 'Cải cách kinh tế, giáo dục và Viện Sùng chính',
        description:
          'Quang Trung ban Chiếu khuyến nông, đề cao chữ Nôm, lập Viện Sùng chính giao La Sơn phu tử Nguyễn Thiếp đứng đầu nhằm chấn hưng đất nước.',
        preferredSlugs: [
          'vien-sung-chinh-va-vai-tro-cua-la-son-phu-tu-nguyen-thiep',
          'chu-nom-va-chinh-sach-viet-hoa-van-tu-thoi-quang-trung',
        ],
        fallbackKeywords: ['Sùng chính', 'Nguyễn Thiếp'],
      },
      {
        year: 1801,
        endYear: 1802,
        dateText: '1801 – 1802',
        title: 'Trận Thị Nại và sự sụp đổ của vương triều Tây Sơn',
        description:
          'Sau khi Quang Trung qua đời sớm (1792), nội bộ Tây Sơn rạn nứt nặng nề; thất bại tại trận thủy chiến Thị Nại (1801) và chiến dịch Bắc phạt (1802) khép lại triều Tây Sơn.',
        preferredSlugs: ['tran-thi-nai-1801', 'chien-dich-bac-phat-1802'],
        fallbackKeywords: ['Thị Nại', '1802'],
      },
    ],
  },

  // 21. Triều Nguyễn (1802 – 1858)
  {
    timelineSlug: 'trieu-nguyen',
    nodes: [
      {
        year: 1802,
        endYear: 1804,
        dateText: '1802 – 1804',
        title: 'Gia Long lập triều Nguyễn và xác lập quốc hiệu Việt Nam',
        description:
          'Nguyễn Ánh thống nhất đất nước từ ải Nam Quan đến mũi Cà Mau, đóng đô ở Huế (1802) và chính thức đổi quốc hiệu là Việt Nam (1804).',
        preferredSlugs: [
          'gia-long-lap-nha-nguyen-quoc-hieu-viet-nam-1802-1804',
          'su-menh-ngoai-giao-cau-phong-va-doi-quoc-hieu-nam-1802',
        ],
        fallbackKeywords: ['Gia Long', 'Việt Nam 1804'],
      },
      {
        year: 1804,
        endYear: 1815,
        dateText: '1804 – 1815',
        title: 'Xây dựng Kinh thành Huế và Hoàng Việt luật lệ',
        description:
          'Triều Nguyễn quy hoạch Kinh thành Huế theo kiến trúc Vauban kết hợp phương Đông và ban hành bộ Hoàng Việt luật lệ (Luật Gia Long) nhằm củng cố tập quyền.',
        preferredSlugs: [
          'kinh-thanh-hue-va-kien-truc-vauban-thoi-nguyen',
          'hoang-viet-luat-le-bo-luat-gia-long',
        ],
        fallbackKeywords: ['Kinh thành Huế', 'Vauban', 'Luật Gia Long'],
      },
      {
        year: 1816,
        endYear: 1824,
        dateText: '1816 – 1824',
        title: 'Kênh Vĩnh Tế và thực thi chủ quyền Hoàng Sa',
        description:
          'Nguyễn Văn Thoại đốc suất đào sông Vĩnh Tế mở rộng giao thương Nam Bộ, đồng thời các vua Gia Long – Minh Mạng đẩy mạnh đo đạc, khẳng định chủ quyền Hoàng Sa.',
        preferredSlugs: [
          'nguyen-van-thoai-va-cong-trinh-dao-song-vinh-te',
          'hoat-dong-thuc-thi-chu-quyen-hoang-sa-thoi-gia-long-minh-menh',
        ],
        fallbackKeywords: ['Vĩnh Tế', 'Hoàng Sa'],
      },
      {
        year: 1838,
        endYear: 1839,
        dateText: '1838 – 1839',
        title: 'Cải cách Minh Mạng, Đại Nam nhất thống toàn đồ và quốc hiệu Đại Nam',
        description:
          'Vua Minh Mạng chia cả nước thành 30 tỉnh và phủ Thừa Thiên, hoàn thiện bản đồ khẳng định lãnh thổ – biển đảo (1838) và đổi quốc hiệu thành Đại Nam (1839).',
        preferredSlugs: [
          'minh-mang-cai-cach-quoc-hieu-dai-nam-1839',
          'dai-nam-nhat-thong-toan-do-chu-quyen-bien-dao',
        ],
        fallbackKeywords: ['Minh Mạng', 'Đại Nam', 'nhất thống toàn đồ'],
      },
      {
        year: 1843,
        endYear: 1855,
        dateText: '1843 – 1855',
        title: 'Khâm định Đại Nam hội điển sự lệ và bản đồ học',
        description:
          'Bộ điển chế hành chính đồ sộ bậc nhất lịch sử phong kiến Việt Nam được biên soạn dưới thời Thiệu Trị – Tự Đức, phản ánh đầy đủ thiết chế nhà nước.',
        preferredSlugs: [
          'kham-dinh-dai-nam-hoi-dien-su-le',
          'ban-do-hoc-tran-van-hoc-va-do-phuc-thinh',
        ],
        fallbackKeywords: ['hội điển sự lệ', 'bản đồ học'],
      },
      {
        year: 1848,
        endYear: 1858,
        dateText: '1848 – 1858',
        title: 'Chính sách bế quan tỏa cảng và khủng hoảng tiền thực dân',
        description:
          'Trước áp lực tàu chiến phương Tây, thiên tai và khởi nghĩa nông dân đầu thời Tự Đức, triều Nguyễn lúng túng bảo thủ ngay trước thềm cuộc xâm lược năm 1858.',
        preferredSlugs: [
          'khung-hoang-xa-hoi-viet-nam-dau-thoi-tu-duc',
          'chinh-sach-cam-dao-va-sat-hai-giao-si-thoi-minh-menh-tu-duc',
        ],
        fallbackKeywords: ['Tự Đức', 'cấm đạo'],
      },
    ],
  },

  // 22. Kháng chiến chống Pháp & Cần Vương (1858 – 1896)
  {
    timelineSlug: 'khang-chien-chong-phap-1858-1896',
    nodes: [
      {
        year: 1858,
        endYear: 1859,
        dateText: '1858 – 1859',
        title: 'Liên quân Pháp – Tây Ban Nha nổ súng tại Đà Nẵng',
        description:
          'Ngày 1/9/1858, thực dân Pháp mở màn xâm lược Việt Nam ở bán đảo Sơn Trà nhưng bị quân dân Nguyễn Tri Phương chặn đứng, buộc chuyển hướng đánh Gia Định (1859).',
        preferredSlugs: [
          'phap-no-sung-da-nang-1858-nam-ky-luc-tinh-1867',
          'lien-quan-phap-tay-ban-nha-tan-cong-da-nang-1858',
          'tran-gia-dinh-1859',
        ],
        fallbackKeywords: ['Đà Nẵng 1858', 'Gia Định 1859'],
      },
      {
        year: 1861,
        endYear: 1864,
        dateText: '1861 – 1864',
        title: 'Trận Đại đồn Chí Hòa và khởi nghĩa Trương Định',
        description:
          'Sau khi thất thủ Chí Hòa, nhân dân Nam Kỳ vẫn kiên cường kháng chiến dưới sự lãnh đạo của "Bình Tây Đại Nguyên Soái" Trương Định và quân sư Nguyễn Đình Chiểu.',
        preferredSlugs: [
          'tran-dai-don-chi-hoa-1861',
          'khoi-nghia-truong-dinh',
        ],
        fallbackKeywords: ['Chí Hòa', 'Trương Định'],
      },
      {
        year: 1862,
        endYear: 1867,
        dateText: '1862 – 1867',
        title: 'Hiệp ước Nhâm Tuất và mất toàn bộ Nam Kỳ lục tỉnh',
        description:
          'Triều đình Huế nhượng ba tỉnh miền Đông theo Hiệp ước Nhâm Tuất (1862); đến năm 1867, Pháp chiếm nốt ba tỉnh miền Tây Vĩnh Long, An Giang, Hà Tiên.',
        preferredSlugs: [
          'hiep-uoc-nham-tuat-1862',
          'phap-chiem-ba-tinh-mien-tay-nam-ky-1867',
        ],
        fallbackKeywords: ['Nhâm Tuất 1862', 'lục tỉnh'],
      },
      {
        year: 1874,
        dateText: '1874',
        title: 'Hiệp ước Giáp Tuất và phong trào Văn Thân',
        description:
          'Triều Nguyễn chính thức thừa nhận chủ quyền của Pháp trên cả sáu tỉnh Nam Kỳ, làm bùng lên làn sóng phản kháng mạnh mẽ như khởi nghĩa Trần Tấn – Đặng Như Mai.',
        preferredSlugs: [
          'hiep-uoc-giap-tuat-1874',
          'khoi-nghia-tran-tan-dang-nhu-mai-1874',
        ],
        fallbackKeywords: ['Giáp Tuất 1874', 'Trần Tấn'],
      },
      {
        year: 1884,
        dateText: '6/6/1884',
        title: 'Hòa ước Giáp Thân (Patenôtre)',
        description:
          'Tiếp nối Hiệp ước Harmand (1883), Hòa ước Patenôtre chính thức xác lập chế độ bảo hộ của thực dân Pháp trên toàn cõi Việt Nam.',
        preferredSlugs: [
          'hoa-uoc-giap-than-patenotre-1884',
          'hiep-uoc-harmand-1883',
        ],
        fallbackKeywords: ['Patenôtre', 'Giáp Thân 1884'],
      },
      {
        year: 1885,
        endYear: 1887,
        dateText: '1885 – 1887',
        title: 'Chiếu Cần Vương và khởi nghĩa Ba Đình, Bãi Sậy',
        description:
          'Vua Hàm Nghi cùng Tôn Thất Thuyết ra Dụ Cần Vương (7/1885), khơi dậy hàng loạt cuộc khởi nghĩa lớn của sĩ phu yêu nước như Ba Đình (Đinh Công Tráng) và Bãi Sậy (Nguyễn Thiện Thuật).',
        preferredSlugs: [
          'du-can-vuong-loi-keu-goi-cuu-nuoc-nam-1885',
          'khoi-nghia-ba-dinh-thanh-hoa',
          'nguyen-thien-thuat-va-khoi-nghia-bai-say',
        ],
        fallbackKeywords: ['Cần Vương', 'Ba Đình', 'Bãi Sậy'],
      },
      {
        year: 1887,
        endYear: 1895,
        dateText: '1887 – 1895',
        title: 'Liên bang Đông Dương, Hương Khê và Yên Thế',
        description:
          'Pháp lập Liên bang Đông Dương (1887) để củng cố bộ máy thuộc địa; nghĩa quân Hương Khê (Phan Đình Phùng) chiến đấu bền bỉ tới 1895 và phong trào nông dân Yên Thế (Hoàng Hoa Thám) còn kéo dài sang đầu thế kỷ XX.',
        preferredSlugs: [
          'lien-bang-dong-duong-va-co-cau-chinh-tri-thuoc-dia',
          'tran-thuy-chien-vu-quang-1894-dinh-cao-chien-thuat-phan-dinh-phung',
          'hoang-hoa-tham-va-khoi-nghia-yen-the',
        ],
        fallbackKeywords: ['Liên bang Đông Dương', 'Phan Đình Phùng', 'Yên Thế'],
      },
    ],
  },

  // 23. Phong trào yêu nước (1897 – 1918)
  {
    timelineSlug: 'phong-trao-yeu-nuoc-1897-1918',
    nodes: [
      {
        year: 1897,
        endYear: 1902,
        dateText: '1897 – 1902',
        title: 'Cải cách Paul Doumer và khai thác thuộc địa lần thứ nhất',
        description:
          'Toàn quyền Paul Doumer xây dựng bộ máy hành chính tập trung, hệ thống thuế khóa hà khắc và khởi công tuyến đường sắt Bắc – Nam nhằm phục vụ khai thác thuộc địa.',
        preferredSlugs: [
          'paul-doumer-toan-quyen-dong-duong',
          'tuyen-duong-sat-bac-nam-ha-noi-sai-gon-1900-1913',
        ],
        fallbackKeywords: ['Paul Doumer', 'đường sắt'],
      },
      {
        year: 1904,
        endYear: 1908,
        dateText: '1904 – 1908',
        title: 'Hội Duy tân và phong trào Đông du của Phan Bội Châu',
        description:
          'Theo khuynh hướng bạo động cầu viện, Phan Bội Châu lập Hội Duy tân (1904) và đưa hàng trăm thanh niên yêu nước sang Nhật Bản học tập.',
        preferredSlugs: [
          'hoi-nghi-thanh-lap-hoi-duy-tan-1904',
          'viet-nam-vong-quoc-su-phan-boi-chau',
        ],
        fallbackKeywords: ['Hội Duy tân', 'Phan Bội Châu'],
      },
      {
        year: 1907,
        endYear: 1908,
        dateText: '1907 – 1908',
        title: 'Đông Kinh Nghĩa thục và tư tưởng Duy tân Phan Châu Trinh',
        description:
          'Với khẩu hiệu "Chấn dân khí, khai dân trí, hậu dân sinh", Lương Văn Can, Nguyễn Quyền và Phan Châu Trinh thúc đẩy cải cách văn hóa, giáo dục kiểu mới.',
        preferredSlugs: [
          'phong-trao-dong-kinh-nghia-thuc-1907-1908',
          'chu-truong-chan-dan-khi-khai-dan-tri-hau-dan-sinh-phan-chau-trinh',
        ],
        fallbackKeywords: ['Đông Kinh Nghĩa thục', 'Phan Châu Trinh'],
      },
      {
        year: 1908,
        dateText: '1908',
        title: 'Phong trào chống sưu thuế ở Trung Kỳ',
        description:
          'Hàng vạn nông dân Quảng Nam, Thừa Thiên, Hà Tĩnh, Quảng Ngãi kéo lên tỉnh lỵ biểu tình phản đối sưu cao thuế nặng, làm rung chuyển chính quyền thuộc địa.',
        preferredSlugs: [
          'phong-trao-khang-thue-thua-thien-1908',
          'nguyen-hang-chi-thu-linh-khang-thue-ha-tinh-1908',
        ],
        fallbackKeywords: ['kháng thuế', 'Trung Kỳ 1908'],
      },
      {
        year: 1912,
        endYear: 1916,
        dateText: '1912 – 1916',
        title: 'Việt Nam Quang Phục Hội và khởi nghĩa Duy Tân (1916)',
        description:
          'Phan Bội Châu chuyển sang chủ trương dân chủ cộng hòa với Quang Phục Hội (1912); ở trong nước, vua Duy Tân cùng Thái Phiên, Trần Cao Vân mưu khởi nghĩa đêm 2/5/1916.',
        preferredSlugs: [
          'hoi-viet-nam-quang-phuc-1912-1914',
          'su-kien-dem-2-5-1916-khoi-nghia-duy-tan',
        ],
        fallbackKeywords: ['Quang Phục', 'Duy Tân 1916'],
      },
      {
        year: 1917,
        endYear: 1918,
        dateText: '1917 – 1918',
        title: 'Khởi nghĩa Thái Nguyên (1917)',
        description:
          'Đội Cấn và Lương Ngọc Quyến lãnh đạo binh lính, tù chính trị nổi dậy làm chủ tỉnh lỵ Thái Nguyên trong nhiều ngày, thể hiện tinh thần quật khởi giữa Thế chiến I.',
        preferredSlugs: [
          'khoi-nghia-thai-nguyen-1917',
          'luong-ngoc-quyen-khoi-nghia-thai-nguyen',
        ],
        fallbackKeywords: ['Thái Nguyên 1917', 'Đội Cấn'],
      },
    ],
  },

  // 24. Phong trào dân tộc dân chủ (1919 – 1930)
  {
    timelineSlug: 'phong-trao-dan-toc-1919-1930',
    nodes: [
      {
        year: 1919,
        dateText: '1919',
        title: 'Bản Yêu sách của nhân dân An Nam tại Hội nghị Versailles',
        description:
          'Nguyễn Ái Quốc gửi 8 điểm yêu sách đòi quyền tự do, dân chủ tối thiểu cho nhân dân Việt Nam, gây tiếng vang lớn trong dư luận quốc tế.',
        preferredSlugs: ['nhung-yeu-sach-cua-nhan-dan-an-nam-hoi-nghi-versailles'],
        fallbackKeywords: ['Versailles', 'yêu sách'],
      },
      {
        year: 1919,
        endYear: 1924,
        dateText: '1919 – 1924',
        title: 'Khai thác thuộc địa lần 2, báo Le Paria và tiếng bom Sa Diện',
        description:
          'Kinh tế thuộc địa biến đổi mạnh làm lớn mạnh giai cấp công nhân; Nguyễn Ái Quốc sáng lập báo Le Paria (1922) và Phạm Hồng Thái gây tiếng bom Sa Diện (1924).',
        preferredSlugs: [
          'khai-thac-thuoc-dia-lan-hai-1919-1929',
          'bao-le-paria-nguoi-cung-kho-nguyen-ai-quoc',
          'tieng-bom-sa-dien-pham-hong-thai-1924',
        ],
        fallbackKeywords: ['Le Paria', 'Sa Diện'],
      },
      {
        year: 1925,
        dateText: '1925',
        title: 'Hội Việt Nam Cách mạng Thanh niên tại Quảng Châu',
        description:
          'Nguyễn Ái Quốc thành lập tổ chức tiền thân của Đảng và mở các lớp huấn luyện cán bộ cách mạng tại Quảng Châu.',
        preferredSlugs: [
          'lop-huan-luyen-cach-mang-quang-chau-1925',
          'dai-hoi-lan-thu-nhat-hoi-viet-nam-cach-mang-thanh-nien',
        ],
        fallbackKeywords: ['Quảng Châu', 'Thanh niên'],
      },
      {
        year: 1927,
        dateText: '1927',
        title: 'Tác phẩm Đường Kách mệnh',
        description:
          'Tập hợp bài giảng tại Quảng Châu, cuốn Đường Kách mệnh đặt nền tảng lý luận, tổ chức và phương pháp cho cách mạng giải phóng dân tộc.',
        preferredSlugs: ['duong-kach-menh'],
        fallbackKeywords: ['Đường Kách mệnh'],
      },
      {
        year: 1930,
        dateText: '3/2/1930',
        title: 'Thành lập Đảng Cộng sản Việt Nam',
        description:
          'Nguyễn Ái Quốc chủ trì Hội nghị hợp nhất các tổ chức cộng sản tại Cửu Long (Hương Cảng), thông qua Cương lĩnh chính trị đầu tiên và chấm dứt cuộc khủng hoảng đường lối.',
        preferredSlugs: [
          'thanh-lap-dang-cong-san-viet-nam-3-2-1930',
          'chanh-cuong-van-tat-va-sach-luoc-van-tat-1930',
          'y-nghia-lich-su-thanh-lap-dang-cong-san-viet-nam',
        ],
        fallbackKeywords: ['thành lập Đảng', 'Cương lĩnh 1930'],
      },
      {
        year: 1930,
        dateText: 'Tháng 2/1930',
        title: 'Khởi nghĩa Yên Bái của Việt Nam Quốc dân Đảng',
        description:
          'Cuộc nổi dậy của Nguyễn Thái Học, Phó Đức Chính thất bại nhanh chóng, đánh dấu bước kết thúc vai trò lãnh đạo cách mạng của khuynh hướng tư sản.',
        preferredSlugs: ['khoi-nghia-yen-bai-1930', 'nguyen-thai-hoc'],
        fallbackKeywords: ['Yên Bái 1930', 'Nguyễn Thái Học'],
      },
    ],
  },

  // 25. Vận động giải phóng dân tộc (1930 – 1945)
  {
    timelineSlug: 'van-dong-giai-phong-1930-1945',
    nodes: [
      {
        year: 1930,
        endYear: 1931,
        dateText: '1930 – 1931',
        title: 'Cao trào cách mạng và Xô viết Nghệ Tĩnh',
        description:
          'Công nhân và nông dân cả nước biểu tình rầm rộ; chính quyền Xô viết sơ khai ra đời tại nhiều xã ở Nghệ An, Hà Tĩnh, trở thành cuộc tổng diễn tập đầu tiên.',
        preferredSlugs: [
          'phong-trao-cach-mang-1930-1931-va-xo-viet-nghe-tinh',
          'bieu-tinh-nong-dan-hung-nguyen-12-9-1930',
        ],
        fallbackKeywords: ['Xô viết Nghệ Tĩnh', '1930-1931'],
      },
      {
        year: 1936,
        endYear: 1939,
        dateText: '1936 – 1939',
        title: 'Mặt trận Dân chủ Đông Dương và đấu tranh nghị trường',
        description:
          'Tận dụng bối cảnh Mặt trận Nhân dân Pháp cầm quyền, Đảng chuyển hướng đấu tranh công khai, hợp pháp đòi dân sinh, dân chủ và tự do báo chí.',
        preferredSlugs: [
          'mat-tran-dan-chu-dong-duong-1938',
          'cuoc-van-dong-dan-chu-tren-mat-tran-bao-chi-1936-1939',
        ],
        fallbackKeywords: ['Mặt trận Dân chủ', '1936-1939'],
      },
      {
        year: 1940,
        dateText: 'Cuối năm 1940',
        title: 'Khởi nghĩa Bắc Sơn và Khởi nghĩa Nam Kỳ',
        description:
          'Hai cuộc nổi dậy vũ trang chống Pháp – Nhật tuy còn gặp khó khăn nhưng đã báo hiệu thời kỳ mới của đấu tranh vũ trang cách mạng.',
        preferredSlugs: ['khoi-nghia-bac-son-1940', 'khoi-nghia-nam-ky-1940'],
        fallbackKeywords: ['Bắc Sơn', 'Nam Kỳ 1940'],
      },
      {
        year: 1941,
        dateText: 'Tháng 5/1941',
        title: 'Nguyễn Ái Quốc về Pắc Bó, thành lập Mặt trận Việt Minh',
        description:
          'Hội nghị Trung ương 8 tại Pắc Bó (Cao Bằng) đặt nhiệm vụ giải phóng dân tộc lên hàng đầu và thành lập Mặt trận Việt Nam Độc lập Đồng minh (Việt Minh).',
        preferredSlugs: [
          'mat-tran-viet-nam-doc-lap-dong-minh-viet-minh',
          'hang-coc-bo-pac-bo',
        ],
        fallbackKeywords: ['Việt Minh', 'Pắc Bó'],
      },
      {
        year: 1944,
        dateText: '22/12/1944',
        title: 'Thành lập Đội Việt Nam Tuyên truyền Giải phóng quân',
        description:
          'Theo chỉ thị của Hồ Chí Minh, đội quân chủ lực đầu tiên gồm 34 chiến sĩ do Võ Nguyên Giáp chỉ huy ra đời tại Cao Bằng, tiền thân của Quân đội nhân dân Việt Nam.',
        preferredSlugs: ['chi-thi-thanh-lap-doi-viet-nam-tuyen-truyen-giai-phong-quan-1944'],
        fallbackKeywords: ['Tuyên truyền Giải phóng quân', '1944'],
      },
      {
        year: 1945,
        dateText: 'Tháng 3 – 8/1945',
        title: 'Khởi nghĩa Ba Tơ và thành lập Ủy ban Dân tộc giải phóng',
        description:
          'Sau khi Nhật đảo chính Pháp (9/3/1945), phong trào kháng Nhật cứu nước bùng nổ mạnh mẽ với khởi nghĩa Ba Tơ và cao trào chuẩn bị Tổng khởi nghĩa.',
        preferredSlugs: [
          'khoi-nghia-ba-to-1945',
          'uy-ban-dan-toc-giai-phong-viet-nam-1945',
        ],
        fallbackKeywords: ['Ba Tơ', 'Dân tộc giải phóng'],
      },
    ],
  },

  // 26. Cách mạng Tháng Tám 1945
  {
    timelineSlug: 'cach-mang-thang-tam',
    nodes: [
      {
        year: 1945,
        dateText: '9/3/1945',
        title: 'Nhật đảo chính Pháp tại Đông Dương',
        description:
          'Phát xít Nhật hất cẳng thực dân Pháp độc chiếm Đông Dương, làm xuất hiện tình thế cách mạng trực tiếp trên cả nước.',
        preferredSlugs: ['nhat-dao-chinh-phap-9-3-1945'],
        fallbackKeywords: ['Nhật đảo chính', '9-3-1945'],
      },
      {
        year: 1945,
        dateText: '13 – 15/8/1945',
        title: 'Thời cơ ngàn năm có một và lệnh Tổng khởi nghĩa',
        description:
          'Nhật đầu hàng Đồng minh không điều kiện; Đảng và Quốc dân Đại hội Tân Trào kịp thời chớp thời cơ phát động toàn dân đứng lên giành chính quyền.',
        preferredSlugs: ['thoi-co-cach-mang-thang-tam'],
        fallbackKeywords: ['thời cơ', 'Tổng khởi nghĩa'],
      },
      {
        year: 1945,
        dateText: '19/8/1945',
        title: 'Khởi nghĩa giành chính quyền tại Hà Nội',
        description:
          'Cuộc mít tinh khổng lồ biến thành biểu tình vũ trang chiếm Phủ Khâm sai, Trại Bảo an binh ở Hà Nội, tạo hiệu ứng quyết định lan khắp Bắc – Trung – Nam.',
        preferredSlugs: ['khoi-nghia-gianh-chinh-quyen-ha-noi-1945'],
        fallbackKeywords: ['19-8-1945', 'Hà Nội'],
      },
      {
        year: 1945,
        dateText: '30/8/1945',
        title: 'Vua Bảo Đại đọc Chiếu thoái vị tại Huế',
        description:
          'Trước sức mạnh quần chúng, vị hoàng đế cuối cùng trao ấn kiếm cho đại diện cách mạng với tuyên ngôn "Làm dân một nước độc lập hơn làm vua một nước nô lệ".',
        preferredSlugs: ['bao-dai-doc-chieu-thoai-vi'],
        fallbackKeywords: ['Bảo Đại', 'thoái vị'],
      },
      {
        year: 1945,
        dateText: '2/9/1945',
        title: 'Chủ tịch Hồ Chí Minh đọc Tuyên ngôn Độc lập',
        description:
          'Tại Quảng trường Ba Đình, Chủ tịch Hồ Chí Minh tuyên bố khai sinh nước Việt Nam Dân chủ Cộng hòa, mở ra kỷ nguyên độc lập, tự do của dân tộc.',
        preferredSlugs: [
          'tuyen-ngon-doc-lap-2-9-1945',
          'chinh-phu-lam-thoi-viet-nam-dan-chu-cong-hoa',
        ],
        fallbackKeywords: ['Tuyên ngôn Độc lập', '2-9-1945'],
      },
      {
        year: 1945,
        dateText: '1945',
        title: 'Tầm vóc và ý nghĩa lịch sử Cách mạng Tháng Tám',
        description:
          'Cuộc cách mạng lật đổ đồng thời ách thực dân Pháp – phát xít Nhật và chế độ phong kiến hàng nghìn năm, cổ vũ phong trào giải phóng dân tộc thế giới.',
        preferredSlugs: ['y-nghia-lich-su-cach-mang-thang-tam'],
        fallbackKeywords: ['ý nghĩa lịch sử'],
      },
    ],
  },

  // 27. Bảo vệ chính quyền & Kháng chiến toàn quốc (1945 – 1950)
  {
    timelineSlug: 'bao-ve-chinh-quyen-1945-1950',
    nodes: [
      {
        year: 1945,
        dateText: '23/9/1945',
        title: 'Nam Bộ kháng chiến và vượt thế "ngàn cân treo sợi tóc"',
        description:
          'Quân dân Sài Gòn – Nam Bộ mở màn đánh Pháp trở lại xâm lược, trong khi cả nước phát động Tuần lễ vàng, diệt giặc đói và giặc dốt.',
        preferredSlugs: ['nam-bo-khang-chien-1945', 'quy-doc-lap-va-tuan-le-vang-1945'],
        fallbackKeywords: ['Nam Bộ kháng chiến', 'Tuần lễ vàng'],
      },
      {
        year: 1946,
        dateText: '6/1 – 9/11/1946',
        title: 'Tổng tuyển cử Quốc hội khóa I và Hiến pháp 1946',
        description:
          'Cuộc tổng tuyển cử phổ thông đầu phiếu đầu tiên bầu Quốc hội thống nhất (6/1/1946) và thông qua bản Hiến pháp dân chủ đầu tiên của Việt Nam (9/11/1946).',
        preferredSlugs: [
          'tong-tuyen-cu-va-hien-phap-1946',
          'tong-tuyen-cu-quoc-hoi-khoa-i-1946',
          'hien-phap-nuoc-viet-nam-dan-chu-cong-hoa-1946',
        ],
        fallbackKeywords: ['Tổng tuyển cử', 'Hiến pháp 1946'],
      },
      {
        year: 1946,
        dateText: '6/3 – 14/9/1946',
        title: 'Hiệp định Sơ bộ và Tạm ước Việt – Pháp',
        description:
          'Chủ tịch Hồ Chí Minh khéo léo thực hiện sách lược "hòa để tiến", gạt 20 vạn quân Tưởng về nước và tranh thủ thời gian chuẩn bị thực lực kháng chiến.',
        preferredSlugs: [
          'hiep-dinh-so-bo-viet-phap-6-3-1946',
          'tam-uoc-viet-phap-14-9-1946',
        ],
        fallbackKeywords: ['Hiệp định Sơ bộ', 'Tạm ước'],
      },
      {
        year: 1946,
        dateText: '19/12/1946',
        title: 'Lời kêu gọi Toàn quốc kháng chiến',
        description:
          'Trước tối hậu thư khiêu khích của Pháp ở Hà Nội, cả dân tộc bước vào cuộc kháng chiến trường kỳ với tinh thần "Quyết tử để cho Tổ quốc quyết sinh".',
        preferredSlugs: [
          'toan-quoc-khang-chien-19-12-1946',
          'loi-keu-goi-toan-quoc-khang-chien-ho-chi-minh-1946',
          'chien-dau-ha-noi-mo-dau-toan-quoc-khang-chien-1946',
        ],
        fallbackKeywords: ['Toàn quốc kháng chiến', '19-12-1946'],
      },
      {
        year: 1947,
        dateText: 'Thu – Đông 1947',
        title: 'Chiến dịch Việt Bắc Thu – Đông 1947',
        description:
          'Quân dân ta bảo vệ an toàn cơ quan đầu não kháng chiến tại Việt Bắc, bẻ gãy hoàn toàn chiến lược "đánh nhanh thắng nhanh" của thực dân Pháp.',
        preferredSlugs: [
          'chien-dich-viet-bac-thu-dong-1947',
          'chien-thang-viet-bac-thu-dong-1947',
        ],
        fallbackKeywords: ['Việt Bắc 1947'],
      },
      {
        year: 1950,
        dateText: 'Thu – Đông 1950',
        title: 'Chiến dịch Biên giới Thu – Đông 1950',
        description:
          'Từ trận đột phá Đông Khê, quân ta khai thông tuyến biên giới Việt – Trung, phá vỡ vòng vây đế quốc và giành quyền chủ động chiến lược trên chiến trường chính Bắc Bộ.',
        preferredSlugs: [
          'chien-dich-bien-gioi-thu-dong-1950',
          'chien-thang-dong-khe-1950',
          'pha-vong-vay-de-quoc-va-quan-he-quoc-te-viet-nam-1950',
        ],
        fallbackKeywords: ['Biên giới 1950', 'Đông Khê'],
      },
    ],
  },

  // 28. Kháng chiến chống Pháp tiến tới toàn thắng (1950 – 1954)
  {
    timelineSlug: 'khang-chien-chong-phap-1945-1954',
    nodes: [
      {
        year: 1951,
        dateText: '1951',
        title: 'Đại hội II của Đảng và Mặt trận Liên Việt',
        description:
          'Đảng ra hoạt động công khai với tên gọi Đảng Lao động Việt Nam, hợp nhất Việt Minh – Liên Việt và ban hành các chính sách kinh tế, tài chính kháng chiến.',
        preferredSlugs: [
          'chinh-cuong-dang-lao-dong-viet-nam-1951',
          'dai-hoi-thong-nhat-viet-minh-lien-viet-1951',
        ],
        fallbackKeywords: ['Đại hội II', 'Liên Việt'],
      },
      {
        year: 1951,
        endYear: 1952,
        dateText: '1951 – 1952',
        title: 'Chiến dịch Hòa Bình và Chiến dịch Tây Bắc',
        description:
          'Quân ta làm phá sản kế hoạch De Lattre de Tassigny và giải phóng vùng đất rộng lớn Tây Bắc, phá tan âm mưu lập "Xứ Thái tự trị".',
        preferredSlugs: [
          'chien-dich-hoa-binh-1951-1952',
          'chien-dich-tay-bac-1952',
        ],
        fallbackKeywords: ['Hòa Bình', 'Tây Bắc 1952'],
      },
      {
        year: 1953,
        dateText: 'Đông – Xuân 1953 – 1954',
        title: 'Chủ trương Đông – Xuân đánh bại Kế hoạch Navarre',
        description:
          'Bộ Chính trị triển khai các đòn tiến công chiến lược phân tán lực lượng Pháp trên khắp chiến trường Đông Dương, buộc Navarre phải co cụm ở Điện Biên Phủ.',
        preferredSlugs: [
          'ke-hoach-navarre-va-am-muu-quan-su-phap-my',
          'chu-truong-tac-chien-dong-xuan-1953-1954',
        ],
        fallbackKeywords: ['Navarre', 'Đông Xuân'],
      },
      {
        year: 1954,
        dateText: '13/3 – 7/5/1954',
        title: 'Chiến dịch Điện Biên Phủ toàn thắng',
        description:
          'Sau 56 ngày đêm khoét núi ngủ hầm từ Him Lam tới đồi A1, quân ta bắt sống tướng De Castries, làm nên chiến thắng "lừng lẫy năm châu, chấn động địa cầu".',
        preferredSlugs: [
          'chien-dich-dien-bien-phu-1954-toan-canh',
          'tran-chien-dau-tren-doi-a1-chia-khoa-vang-dien-bien-phu',
          'bat-song-tuong-de-castries-va-bo-tham-muu-tap-doan-cu-diem',
        ],
        fallbackKeywords: ['Điện Biên Phủ', 'đồi A1', 'De Castries'],
      },
      {
        year: 1954,
        dateText: '20/7/1954',
        title: 'Ký kết Hiệp định Genève về Đông Dương',
        description:
          'Hiệp định Genève công nhận độc lập, chủ quyền, thống nhất và toàn vẹn lãnh thổ của Việt Nam, Lào, Campuchia; lấy vĩ tuyến 17 làm giới tuyến quân sự tạm thời.',
        preferredSlugs: [
          'hiep-dinh-geneve-20-7-1954',
          'tam-anh-huong-quoc-te-cua-hiep-dinh-gioneve-1954',
        ],
        fallbackKeywords: ['Genève', 'Giơnevơ'],
      },
      {
        year: 1954,
        dateText: '10/10/1954',
        title: 'Tiếp quản Thủ đô Hà Nội',
        description:
          'Đại đoàn Quân Tiên Phong tiến vào tiếp quản Hà Nội giữa rừng cờ hoa, khép lại thắng lợi cuộc kháng chiến 9 năm chống thực dân Pháp.',
        preferredSlugs: ['tiep-quan-thu-do-ha-noi-10-10-1954'],
        fallbackKeywords: ['tiếp quản Thủ đô', '10-10-1954'],
      },
    ],
  },

  // 29. Xây dựng miền Bắc & Đồng Khởi (1954 – 1965)
  {
    timelineSlug: 'xay-dung-mien-bac-dong-khoi-1954-1965',
    nodes: [
      {
        year: 1954,
        endYear: 1956,
        dateText: '1954 – 1956',
        title: 'Cải cách ruộng đất và sửa sai ở miền Bắc',
        description:
          'Miền Bắc xóa bỏ chế độ sở hữu ruộng đất phong kiến thực hiện "người cày có ruộng", đồng thời thẳng thắn sửa chữa các sai lầm trong quá trình triển khai tại Hội nghị Trung ương 10.',
        preferredSlugs: [
          'cai-cach-ruong-dat-mien-bac-1953-1956',
          'hoi-nghi-trung-uong-10-dang-lao-dong-viet-nam-1956',
        ],
        fallbackKeywords: ['cải cách ruộng đất', 'sửa sai'],
      },
      {
        year: 1955,
        endYear: 1959,
        dateText: '1955 – 1959',
        title: 'Chiến dịch Tố cộng – Diệt cộng và Luật 10/59',
        description:
          'Chính quyền Ngô Đình Diệm từ chối hiệp thương tổng tuyển cử, đàn áp khốc liệt lực lượng cách mạng và lê máy chém khắp miền Nam theo Luật 10/59.',
        preferredSlugs: [
          'tuyen-bo-tu-choi-hiep-thuong-tong-tuyen-cu-cua-ngo-dinh-diem',
          'luat-10-59-va-chinh-sach-to-cong-diet-cong',
        ],
        fallbackKeywords: ['Luật 10/59', 'Tố cộng'],
      },
      {
        year: 1959,
        endYear: 1960,
        dateText: '1959 – 1960',
        title: 'Phong trào Đồng Khởi bùng nổ ở Bến Tre',
        description:
          'Dưới ánh sáng Nghị quyết 15 và sự dẫn dắt của "Đội quân tóc dài" (Nguyễn Thị Định), cao trào Đồng Khởi lan rộng khắp miền Nam, chuyển cách mạng từ thế giữ gìn sang tiến công.',
        preferredSlugs: [
          'phong-trao-dong-khoi-1959-1960',
          'phong-trao-dong-khoi-ben-tre-1960',
          'nhan-vat-nguyen-thi-dinh',
        ],
        fallbackKeywords: ['Đồng Khởi', 'Bến Tre', 'Nguyễn Thị Định'],
      },
      {
        year: 1960,
        dateText: '20/12/1960',
        title: 'Thành lập Mặt trận Dân tộc Giải phóng miền Nam Việt Nam',
        description:
          'Do Luật sư Nguyễn Hữu Thọ làm Chủ tịch, Mặt trận quy tụ rộng rãi các tầng lớp nhân dân miền Nam đoàn kết đấu tranh chống Mỹ – Diệm.',
        preferredSlugs: [
          'thanh-lap-mat-tran-dan-toc-giai-phong-mien-nam',
          'nhan-vat-nguyen-huu-tho',
        ],
        fallbackKeywords: ['Mặt trận Dân tộc Giải phóng', 'Nguyễn Hữu Thọ'],
      },
      {
        year: 1963,
        dateText: '1963',
        title: 'Chiến thắng Ấp Bắc và cuộc đảo chính Ngô Đình Diệm',
        description:
          'Ấp Bắc (1/1963) mở đầu phong trào thi đua đánh bại chiến thuật trực thăng vận, thiết xa vận của Mỹ; cuối năm đó chế độ Ngô Đình Diệm sụp đổ (11/1963).',
        preferredSlugs: [
          'chien-thang-ap-bac-1963',
          'cuoc-dao-chinh-ngo-dinh-diem-1963',
        ],
        fallbackKeywords: ['Ấp Bắc', 'đảo chính 1963'],
      },
      {
        year: 1964,
        endYear: 1965,
        dateText: '1964 – Đầu 1965',
        title: 'Sự kiện Vịnh Bắc Bộ và Chiến dịch Bình Giã',
        description:
          'Mỹ dựng sự kiện Vịnh Bắc Bộ (8/1964) để ném bom miền Bắc, trong khi thắng lợi Bình Giã làm phá sản hoàn toàn chiến lược "Chiến tranh đặc biệt".',
        preferredSlugs: [
          'su-kien-vinh-bac-bo-1964',
          'chien-dich-binh-gia-1964-1965',
        ],
        fallbackKeywords: ['Vịnh Bắc Bộ', 'Bình Giã'],
      },
    ],
  },

  // 30. Kháng chiến chống Mỹ cứu nước (1965 – 1975)
  {
    timelineSlug: 'khang-chien-chong-my-1954-1975',
    nodes: [
      {
        year: 1965,
        dateText: '1965',
        title: 'Chiến lược "Chiến tranh cục bộ" và trận Plâyme – Ia Đrăng',
        description:
          'Mỹ ồ ạt đưa quân viễn chinh vào miền Nam và mở chiến dịch Sấm rền ném bom miền Bắc; cả nước phát động Ba sẵn sàng, Ba đảm đang chi viện tiền tuyến.',
        preferredSlugs: [
          'chien-luoc-chien-tranh-cuc-bo-cua-my-1965-1968',
          'chien-dich-playme-ia-drang-1965',
          'phong-trao-ba-san-sang-ba-dam-dang-nam-1965',
        ],
        fallbackKeywords: ['Chiến tranh cục bộ', 'Ia Đrăng'],
      },
      {
        year: 1968,
        dateText: 'Tết 1968',
        title: 'Tổng tiến công và nổi dậy Tết Mậu Thân 1968',
        description:
          'Đòn tiến công đồng loạt vào hàng chục đô thị lớn từ Sài Gòn tới Huế đã làm lung lay ý chí xâm lược của Mỹ, buộc Washington ngồi vào bàn đàm phán Paris.',
        preferredSlugs: [
          'tong-tien-cong-tet-mau-than-1968',
          'tong-tien-cong-va-noi-day-tet-mau-than-1968',
        ],
        fallbackKeywords: ['Mậu Thân 1968'],
      },
      {
        year: 1969,
        endYear: 1971,
        dateText: '1969 – 1971',
        title: '"Việt Nam hóa chiến tranh" và chiến dịch Hạ Lào',
        description:
          'Mỹ chuyển sang chiến lược "dùng người Việt đánh người Việt"; quân dân ta bẻ gãy cuộc hành quân cắt đứt đường Hồ Chí Minh tại Đường 9 – Nam Lào (1971).',
        preferredSlugs: [
          'chien-luoc-viet-nam-hoa-chien-tranh-cua-my',
          'chien-dich-phan-cong-ha-lao-1971',
        ],
        fallbackKeywords: ['Việt Nam hóa', 'Hạ Lào 1971'],
      },
      {
        year: 1972,
        dateText: 'Mùa hè 1972',
        title: '81 ngày đêm bảo vệ Thành cổ Quảng Trị',
        description:
          'Cuộc tiến công chiến lược 1972 và trận giữ Thành cổ Quảng Trị oanh liệt tạo bước ngoặt lớn cả trên chiến trường lẫn bàn hội nghị ngoại giao.',
        preferredSlugs: ['tran-thanh-co-quang-tri-81-ngay-dem'],
        fallbackKeywords: ['Thành cổ Quảng Trị', '1972'],
      },
      {
        year: 1972,
        dateText: '18 – 29/12/1972',
        title: 'Chiến thắng "Điện Biên Phủ trên không" ở Hà Nội',
        description:
          'Trong 12 ngày đêm lịch sử, quân dân miền Bắc bắn rơi hàng chục máy bay chiến lược B-52 của Mỹ (chiến dịch Linebacker II), buộc Mỹ ngừng ném bom.',
        preferredSlugs: [
          'dien-bien-phu-tren-khong-12-1972',
          'chien-dich-linebacker-ii-1972',
        ],
        fallbackKeywords: ['Điện Biên Phủ trên không', 'Linebacker II'],
      },
      {
        year: 1973,
        dateText: '27/1/1973',
        title: 'Ký kết Hiệp định Paris về chấm dứt chiến tranh',
        description:
          'Mỹ cam kết tôn trọng độc lập, chủ quyền, thống nhất của Việt Nam và rút hết quân viễn chinh khỏi miền Nam, tạo cục diện "đánh cho Mỹ cút".',
        preferredSlugs: [
          'hiep-dinh-paris-27-1-1973',
          'le-ky-tat-hiep-dinh-paris-23-1-1973',
        ],
        fallbackKeywords: ['Hiệp định Paris', '1973'],
      },
      {
        year: 1974,
        dateText: '19/1/1974',
        title: 'Hải chiến Hoàng Sa bảo vệ chủ quyền biển đảo',
        description:
          'Sự kiện lực lượng nước ngoài dùng vũ lực cưỡng chiếm quần đảo Hoàng Sa ghi dấu tinh thần chiến đấu bảo vệ chủ quyền thiêng liêng và cuộc đấu tranh pháp lý bền bỉ của Việt Nam.',
        preferredSlugs: [
          'hai-chien-hoang-sa-19-1-1974',
          'hai-chien-hoang-sa-thang-1-1974-va-cuoc-dau-tranh-phap-ly',
        ],
        fallbackKeywords: ['Hoàng Sa 1974'],
      },
      {
        year: 1975,
        dateText: '30/4/1975',
        title: 'Chiến dịch Hồ Chí Minh toàn thắng và thống nhất đất nước',
        description:
          'Tiếp nối thắng lợi Tây Nguyên – Huế – Đà Nẵng, 5 cánh quân thần tốc tiến vào Sài Gòn trưa 30/4/1975, kết thúc trọn vẹn 21 năm kháng chiến chống Mỹ cứu nước.',
        preferredSlugs: [
          'chien-dich-ho-chi-minh-30-4-1975',
          'chien-dich-ho-chi-minh-lich-su-1975',
          'xe-tang-390-huc-do-cong-dinh-doc-lap',
        ],
        fallbackKeywords: ['Hồ Chí Minh 1975', 'Dinh Độc Lập'],
      },
    ],
  },

  // 31. Thống nhất & bảo vệ Tổ quốc (1975 – 1986)
  {
    timelineSlug: 'thong-nhat-bao-ve-to-quoc-1975-1986',
    nodes: [
      {
        year: 1975,
        dateText: 'Tháng 11/1975',
        title: 'Hội nghị Hiệp thương chính trị thống nhất nước nhà',
        description:
          'Đoàn đại biểu hai miền họp tại Dinh Độc Lập nhất trí hoàn thành thống nhất đất nước về mặt nhà nước, khắc phục hậu quả chiến tranh và xóa nạn mù chữ miền Nam.',
        preferredSlugs: [
          'hoi-nghi-hiep-thuong-chinh-tri-thong-nhat-11-1975',
          'nghi-quyet-24-ban-chap-hanh-trung-uong-dang-1975',
        ],
        fallbackKeywords: ['Hiệp thương chính trị', 'Nghị quyết 24'],
      },
      {
        year: 1976,
        dateText: '2/7/1976',
        title: 'Tái thống nhất nước Cộng hòa Xã hội chủ nghĩa Việt Nam',
        description:
          'Sau cuộc Tổng tuyển cử bầu Quốc hội chung (25/4/1976), Quốc hội khóa VI quyết định lấy quốc hiệu CHXHCN Việt Nam, chọn Hà Nội là Thủ đô và thông qua Quốc kỳ, Quốc huy, Quốc ca.',
        preferredSlugs: [
          'tai-thong-nhat-nuoc-chxhcn-viet-nam-2-7-1976',
          'tong-tuyen-cu-bau-quoc-hoi-thong-nhat-1976',
          'quoc-hoi-khoa-vi-ky-hop-dau-tien-1976',
        ],
        fallbackKeywords: ['CHXHCN Việt Nam', 'Quốc hội khóa VI'],
      },
      {
        year: 1977,
        dateText: '20/9/1977',
        title: 'Việt Nam gia nhập Liên hợp quốc',
        description:
          'Việt Nam chính thức trở thành thành viên thứ 149 của Liên hợp quốc, nâng cao vị thế quốc tế giữa bối cảnh còn nhiều khó khăn sau chiến tranh.',
        preferredSlugs: [
          'viet-nam-gia-nhap-lien-hop-quoc-20-9-1977',
          'viet-nam-gia-nhap-lien-hop-quoc-1977',
        ],
        fallbackKeywords: ['Liên hợp quốc', '1977'],
      },
      {
        year: 1978,
        endYear: 1979,
        dateText: '1978 – 1979',
        title: 'Chiến tranh bảo vệ biên giới Tây Nam và phía Bắc',
        description:
          'Quân dân Việt Nam đánh bại cuộc xâm phạm của tập đoàn diệt chủng Pôn Pốt – giúp nhân dân Campuchia hồi sinh, và kiên cường bảo vệ chủ quyền biên giới phía Bắc đầu năm 1979.',
        preferredSlugs: [
          'khang-chien-bao-ve-bien-gioi-tay-nam-va-phia-bac',
          'chien-thang-chien-tran-bao-ve-to-quoc-bien-gioi-phia-bac-1979',
          'hiep-uoc-hoa-binh-huu-nghi-va-hop-tac-viet-nam-campuchia-1979',
        ],
        fallbackKeywords: ['biên giới Tây Nam', 'biên giới phía Bắc 1979'],
      },
      {
        year: 1981,
        dateText: '1981',
        title: 'Chỉ thị 100 (Khoán 100) mở đường đổi mới nông nghiệp',
        description:
          'Bước đột phá khoán sản phẩm đến nhóm và người lao động trong hợp tác xã tạo động lực tăng nhanh sản lượng lương thực những năm đầu thập niên 1980.',
        preferredSlugs: [
          'chi-thi-100-ct-tu-ve-khoan-san-pham-trong-hop-tac-xa-nong-nghiep',
          'khoan-100-va-cai-tien-quan-ly-trong-nong-nghiep',
        ],
        fallbackKeywords: ['Khoán 100', 'Chỉ thị 100'],
      },
      {
        year: 1985,
        dateText: '1985',
        title: 'Điều chỉnh Giá – Lương – Tiền và Nghị quyết Trung ương 8',
        description:
          'Hội nghị Trung ương 8 (khóa V) chủ trương dứt khoát xóa bỏ cơ chế tập trung quan liêu bao cấp; những vấp váp kinh tế thúc đẩy yêu cầu đổi mới toàn diện vào năm 1986.',
        preferredSlugs: [
          'hoi-nghi-trung-uong-8-khoa-v-va-chu-truong-xoa-bo-bao-cap-1985',
          'cuoc-dieu-chinh-gia-luong-tien-nam-1985',
        ],
        fallbackKeywords: ['Giá – Lương – Tiền', 'bao cấp'],
      },
    ],
  },

  // 32. Công cuộc Đổi mới & Hội nhập quốc tế (1986 – nay)
  {
    timelineSlug: 'thoi-ky-doi-moi-1986-2000',
    newTitle: 'Công cuộc Đổi mới & Hội nhập quốc tế (1986 – nay)',
    nodes: [
      {
        year: 1986,
        dateText: 'Tháng 12/1986',
        title: 'Đại hội VI và bước ngoặt lịch sử Đổi Mới',
        description:
          'Đảng quyết định nhìn thẳng vào sự thật, xóa bỏ cơ chế bao cấp, phát triển kinh tế nhiều thành phần và thực hiện ba chương trình kinh tế lớn.',
        preferredSlugs: [
          'cong-cuoc-doi-moi-dai-hoi-vi-1986',
          'dai-hoi-dang-lan-thu-vi',
          'ba-chuong-trinh-kinh-te-lon-1986-1990',
        ],
        fallbackKeywords: ['Đại hội VI', 'Đổi Mới 1986'],
      },
      {
        year: 1988,
        dateText: '14/3/1988',
        title: 'Sự kiện Gạc Ma và Khoán 10 nông nghiệp',
        description:
          '64 chiến sĩ Hải quân Việt Nam anh dũng hy sinh bảo vệ chủ quyền tại đảo Gạc Ma (Trường Sa); cùng năm đó Khoán 10 giúp Việt Nam chuyển từ thiếu ăn sang xuất khẩu gạo.',
        preferredSlugs: [
          'su-kien-gac-ma-14-3-1988-va-vong-tron-bat-tu-bao-ve-truong-sa',
          'khoan-100-va-khoan-10-nong-nghiep',
        ],
        fallbackKeywords: ['Gạc Ma', 'Khoán 10'],
      },
      {
        year: 1991,
        dateText: '1991',
        title: 'Bình thường hóa quan hệ Việt – Trung và Cương lĩnh 1991',
        description:
          'Việt Nam và Trung Quốc chính thức bình thường hóa quan hệ ngoại giao (11/1991), cùng Đại hội VII mở ra đường lối đối ngoại đa phương hóa, đa dạng hóa.',
        preferredSlugs: [
          'binh-thuong-hoa-quan-he-viet-trung-1991',
          'binh-thuong-hoa-quan-he-ngoai-giao-viet-nam-trung-quoc-1991',
          'cuong-linh-xay-dung-dat-nuoc-1991',
        ],
        fallbackKeywords: ['Việt – Trung 1991', 'Cương lĩnh 1991'],
      },
      {
        year: 1992,
        endYear: 1994,
        dateText: '1992 – 1994',
        title: 'Đường dây 500kV Bắc – Nam và Thủy điện Hòa Bình',
        description:
          'Hai đại công trình năng lượng thế kỷ hoàn thành năm 1994, nối liền lưới điện quốc gia và tạo nền móng hạ tầng cho thời kỳ công nghiệp hóa.',
        preferredSlugs: [
          'duong-day-500kv-bac-nam-mach-mau-nang-luong-quoc-gia',
          'nha-may-thuy-dien-hoa-binh-cong-trinh-the-ky',
        ],
        fallbackKeywords: ['500kV', 'Thủy điện Hòa Bình'],
      },
      {
        year: 1995,
        dateText: 'Tháng 7/1995',
        title: 'Bình thường hóa Việt – Mỹ và gia nhập ASEAN',
        description:
          'Trong cùng tháng 7/1995, Việt Nam thiết lập quan hệ ngoại giao với Hoa Kỳ (11/7) và trở thành thành viên thứ 7 của ASEAN (28/7), phá vỡ hoàn toàn thế bao vây cấm vận.',
        preferredSlugs: [
          'binh-thuong-hoa-viet-my-va-gia-nhap-asean-1995',
          'viet-nam-gia-nhap-asean-28-7-1995-buoc-ngoat-hoi-nhap-khu-vuc',
        ],
        fallbackKeywords: ['Việt – Mỹ 1995', 'ASEAN'],
      },
      {
        year: 1998,
        endYear: 2007,
        dateText: '1998 – 2007',
        title: 'Gia nhập APEC (1998), BTA (2000) và WTO (2007)',
        description:
          'Tiến trình hội nhập kinh tế quốc tế sâu rộng giúp Việt Nam tham gia chuỗi giá trị toàn cầu, thúc đẩy tăng trưởng xuất khẩu và thu hút mạnh dòng vốn FDI.',
        preferredSlugs: [
          'viet-nam-gia-nhap-apec-1998-va-wto-2007',
          'hiep-dinh-thuong-mai-song-phuong-viet-nam-hoa-ky-bta',
        ],
        fallbackKeywords: ['APEC', 'WTO', 'BTA'],
      },
      {
        year: 2013,
        endYear: 2014,
        dateText: '2013 – 2014',
        title: 'Hiến pháp 2013 và sự kiện giàn khoan Hải Dương 981 (2014)',
        description:
          'Hiến pháp 2013 nhấn mạnh quyền con người, quyền công dân và kinh tế thị trường định hướng XHCN; năm 2014 Việt Nam kiên trì đấu tranh hòa bình, pháp lý bảo vệ chủ quyền trên Biển Đông.',
        preferredSlugs: ['hien-phap-2013-va-su-kien-hai-duong-981-2014'],
        fallbackKeywords: ['Hiến pháp 2013', 'Hải Dương 981'],
      },
      {
        year: 2020,
        endYear: 2025,
        dateText: '2020 – 2025',
        title: 'Vượt qua đại dịch COVID-19 và cải cách hành chính 2025',
        description:
          'Việt Nam kiên cường phục hồi kinh tế sau đại dịch COVID-19, đẩy mạnh chuyển đổi số và triển khai cuộc cải cách tinh gọn tổ chức bộ máy hành chính quy mô lớn năm 2025.',
        preferredSlugs: ['viet-nam-vuot-qua-covid-19-va-cai-cach-hanh-chinh-2025'],
        fallbackKeywords: ['COVID-19', 'cải cách hành chính 2025'],
      },
    ],
  },
];
