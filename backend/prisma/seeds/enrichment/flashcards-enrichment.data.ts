export interface EnrichmentFlashcardDeckSpec {
  readonly title: string;
  readonly description: string;
  readonly cards: readonly { readonly front: string; readonly back: string }[];
}

export const ENRICHMENT_FLASHCARD_DECKS: readonly EnrichmentFlashcardDeckSpec[] =
  [
    {
      title: 'Chống Bắc thuộc & Công cuộc Giành tự chủ (40 – 938)',
      description:
        'Tổng hợp các cuộc khởi nghĩa tiêu biểu từ Hai Bà Trưng đến chiến thắng Bạch Đằng 938 theo SGK Lịch sử GDPT 2018.',
      cards: [
        {
          front: 'Khởi nghĩa Hai Bà Trưng (40 – 43)',
          back: '- **Mốc thời gian:** Mùa xuân **năm 40** bùng nổ, đến năm **42 – 43** bị nhà Hán (Mã Viện) đàn áp.\n- **Lãnh đạo:** Trưng Trắc và Trưng Nhị, xưng vương đóng đô ở **Mê Linh**.\n- **Ý nghĩa:** Cuộc khởi nghĩa lớn đầu tiên mở đầu thời kì đấu tranh giành độc lập, tự chủ thời Bắc thuộc.',
        },
        {
          front: 'Khởi nghĩa Bà Triệu (248)',
          back: '- **Mốc thời gian:** **Năm 248** tại vùng Cửu Chân (Thanh Hóa), chống ách đô hộ nhà Ngô.\n- **Lãnh đạo:** Triệu Thị Trinh (Bà Triệu) cùng anh trai Triệu Quốc Đạt.\n- **Ý nghĩa:** Làm rung chuyển chính quyền đô hộ nhà Ngô, khẳng định ý chí quật cường và vai trò phụ nữ Việt.',
        },
        {
          front: 'Khởi nghĩa Lý Bí & Nước Vạn Xuân (542 – 602)',
          back: '- **Mốc thời gian:** Bùng nổ **542** chống nhà Lương; mùa xuân **544** Lý Bí lên ngôi **Lý Nam Đế**, lập nước **Vạn Xuân**.\n- **Tiếp nối:** Triệu Quang Phục giữ căn cứ đầm Dạ Trạch; đến **602** bị nhà Tùy đàn áp.\n- **Ý nghĩa:** Lần đầu tiên sau thời Hùng Vương dựng quốc hiệu và chính quyền độc lập tự chủ.',
        },
        {
          front: 'Chiến thuật của Triệu Quang Phục (Triệu Việt Vương)',
          back: '- **Mốc thời gian:** **548 – 550**, sau khi Lý Nam Đế mất.\n- **Địa bàn & chiến thuật:** Lập căn cứ tại đầm lầy **Dạ Trạch** (Hưng Yên), áp dụng **đánh du kích** ban đêm tập kích quân Lương.\n- **Ý nghĩa:** Kháng chiến thắng lợi, giữ vững nước Vạn Xuân thêm nhiều thập niên.',
        },
        {
          front: 'Khởi nghĩa Mai Thúc Loan (713 – 722)',
          back: '- **Mốc thời gian:** Khoảng **713 – 722**, chống chính sách cống nạp nặng nề (quả vải) của nhà Đường.\n- **Căn cứ:** **Vạn An** (Nam Đàn, Nghệ An); tự xưng **Mai Hắc Đế**, liên kết lực lượng trong vùng đánh chiếm Tống Bình.\n- **Ý nghĩa:** Giành quyền làm chủ trong gần một thập niên, giáng đòn mạnh vào ách cai trị nhà Đường.',
        },
        {
          front: 'Khởi nghĩa Phùng Hưng (cuối thế kỉ VIII)',
          back: '- **Mốc thời gian:** Khoảng **776 – 791** (SGK GDPT 2018 tùy bộ ghi khoảng 776 – 779 hoặc 776 – 791).\n- **Diễn biến:** Khởi phát từ Đường Lâm, đánh chiếm phủ thành **Tống Bình**, giành quyền tự chủ một thời gian ngắn.\n- **Ý nghĩa:** Được nhân dân tôn kính gọi là **Bố Cái Đại Vương**, khơi dậy ý chí tự chủ trước nhà Đường.',
        },
        {
          front: 'Khúc Thừa Dụ giành quyền tự chủ (905)',
          back: '- **Mốc thời gian:** **Năm 905**, chớp thời cơ nhà Đường suy sụp.\n- **Hành động:** Tự xưng **Tiết độ sứ** ở thành Tống Bình (Hà Nội), xây dựng bộ máy tự chủ khéo léo.\n- **Ý nghĩa:** Đặt nền móng vững chắc cho nền **tự chủ** của người Việt, bước ngoặt kết thúc hơn 1000 năm lệ thuộc trực tiếp.',
        },
        {
          front: 'Cải cách của Khúc Hạo (907 – 917)',
          back: '- **Mốc thời gian:** **907 – 917**, sau khi kế vị Khúc Thừa Dụ.\n- **Chính sách nổi bật:** Chủ trương **“chính sự cốt chuộng khoan dung, giản dị, nhân dân đều được yên vui”**; định lại hộ tịch, bãi bỏ thuế cũ, chia lại lộ – phủ – châu – giáp – xã.\n- **Ý nghĩa:** Củng cố vững chắc nền tự chủ của họ Khúc trước thế lực phương Bắc.',
        },
        {
          front: 'Dương Đình Nghệ đánh quân Nam Hán (931)',
          back: '- **Mốc thời gian:** **Năm 931**.\n- **Diễn biến:** Đem quân từ Ái Châu (Thanh Hóa) ra bao vây thành **Đại La**, đánh tan viện binh Nam Hán, tự xưng Tiết độ sứ.\n- **Ý nghĩa:** Khôi phục và bảo vệ vững chắc quyền tự chủ sau khi họ Khúc thất bại (930).',
        },
        {
          front: 'Chiến thắng Bạch Đằng của Ngô Quyền (938)',
          back: '- **Mốc thời gian:** Cuối **năm 938** trên cửa sông **Bạch Đằng**.\n- **Nghệ thuật quân sự:** Lợi dụng **thủy triều** lên xuống, bố trí **bãi cọc gỗ bịt sắt** ngầm dưới lòng sông, nhử thuyền giặc Nam Hán (Hoằng Tháo) vào bẫy.\n- **Ý nghĩa:** **Chấm dứt hoàn toàn thời kì Bắc thuộc**, mở ra kỷ nguyên độc lập, tự chủ lâu dài.',
        },
        {
          front: 'Chính sách đồng hóa & Sức sống văn hóa Việt thời Bắc thuộc',
          back: '- **Chính sách phương Bắc:** Áp đặt bộ máy cai trị trực tiếp, bóc lột thuế khóa/cống nạp, truyền bá Nho giáo và chữ Hán để **đồng hóa**.\n- **Sức sống Việt:** Bảo tồn tiếng Việt, tục ăn trầu, nhuộm răng đen, thờ cúng tổ tiên, lễ hội làng xã.\n- **Ý nghĩa:** Là nền tảng tinh thần giúp dân tộc liên tục nổi dậy và giữ vững bản sắc qua hơn một nghìn năm.',
        },
      ],
    },
    {
      title: 'Đại Việt thời Lý – Trần – Lê Sơ: Kinh tế, Văn hóa & Quân sự',
      description:
        'Những dấu son chính trị, kinh tế, giáo dục, pháp luật và nghệ thuật quân sự đỉnh cao thời Đại Việt (1009 – 1527).',
      cards: [
        {
          front: 'Chiếu dời đô & Quốc hiệu Đại Việt thời Lý',
          back: '- **Năm 1010:** Lý Công Uẩn (Lý Thái Tổ) ban **Chiếu dời đô**, rời Hoa Lư ra thành **Đại La** và đổi tên thành **Thăng Long**.\n- **Năm 1054:** Vua Lý Thánh Tông đổi quốc hiệu nước ta thành **Đại Việt**.\n- **Ý nghĩa:** Mở ra thời kỳ phát triển rực rỡ, lâu dài của nền văn minh Thăng Long – Đại Việt.',
        },
        {
          front:
            'Kháng chiến chống Tống & kế sách "Tiên phát chế nhân" (1075 – 1077)',
          back: '- **1075:** **Lý Thường Kiệt** chủ động đánh sang châu Khâm, châu Liêm và hạ thành **Ung Châu** phá bàn đạp xâm lược của nhà Tống.\n- **1076 – 1077:** Xây dựng **phòng tuyến sông Như Nguyệt**, tương truyền bài thơ thần **Nam quốc sơn hà**, chủ động giảng hòa khi giặc suy kiệt.\n- **Ý nghĩa:** Bảo vệ vững chắc nền độc lập non trẻ của Đại Việt.',
        },
        {
          front: 'Văn Miếu, Quốc Tử Giám & Khoa cử đầu tiên thời Lý',
          back: '- **Năm 1070:** Xây dựng **Văn Miếu** ở Thăng Long.\n- **Năm 1075:** Mở khoa thi **Minh kinh bác học** – khoa thi đầu tiên trong lịch sử Việt Nam.\n- **Năm 1076:** Mở **Quốc Tử Giám** – trường đại học đầu tiên của nước ta.\n- **Ý nghĩa:** Đặt nền móng cho truyền thống hiếu học, đào tạo hiền tài quản trị đất nước.',
        },
        {
          front: 'Ba lần kháng chiến chống Nguyên – Mông thời Trần',
          back: '- **3 lần thắng lợi:** **1258** (Mông Cổ), **1285** và **1287 – 1288** (Nguyên).\n- **Nghệ thuật nổi bật:** Kế sách **“vườn không nhà trống”**, lấy đoản binh thắng trường trận, phản công đúng thời cơ tại **Chương Dương, Hàm Tử, Vạn Kiếp, Bạch Đằng (1288)**.\n- **Ý nghĩa:** Bảo vệ độc lập Đại Việt, góp phần chặn đứng tham vọng bành trướng của đế chế Mông – Nguyên.',
        },
        {
          front: 'Hội nghị Bình Than & Hội nghị Diên Hồng',
          back: '- **Bình Than (1282):** Hội nghị quân sự của vương hầu, tướng lĩnh bàn kế đánh giặc Nguyên.\n- **Diên Hồng (đầu 1285):** Thái thượng hoàng Trần Thánh Tông triệu tập (cùng vua Trần Nhân Tông chủ trì) các bậc **bô lão** cả nước, đồng thanh hô **“Đánh!”**.\n- **Ý nghĩa:** Biểu tượng rực rỡ của tinh thần dân chủ quân sự và khối đại đoàn kết toàn dân – “vua tôi đồng lòng”.',
        },
        {
          front: 'Kinh tế nông nghiệp & Chế độ Điền trang – Thái ấp thời Trần',
          back: '- **Thủy lợi:** Đặt chức **Hà đê sứ** trông coi đắp đê **quai vạc** dọc sông lớn.\n- **Sở hữu ruộng đất:** Vương hầu quý tộc được phép khai hoang lập **điền trang**, ban cấp **thái ấp**.\n- **Ý nghĩa:** Củng cố tiềm lực lương thực – hậu cần, tạo cơ sở vật chất vững chắc cho 3 lần kháng chiến.',
        },
        {
          front: 'Thiền phái Trúc Lâm Yên Tử (1299)',
          back: '- **Người sáng lập:** Thượng hoàng **Trần Nhân Tông** (Phật hoàng) xuất gia tại núi Yên Tử (Quảng Ninh) **năm 1299**.\n- **Đặc điểm:** Thống nhất các dòng Thiền hiện có, đề cao tinh thần **“cư trần lạc đạo”** – gắn bó với đời sống và trách nhiệm dân tộc.\n- **Ý nghĩa:** Thành tựu tư tưởng – tôn giáo mang đậm bản sắc tự chủ Đại Việt.',
        },
        {
          front: 'Khởi nghĩa Lam Sơn (1418 – 1427)',
          back: '- **Lãnh đạo:** **Lê Lợi** (Bình Định Vương) cùng quân sư **Nguyễn Trãi** chống quân Minh đô hộ.\n- **Mốc tiêu biểu:** **Tốt Động – Chúc Động (1426)**, **Chi Lăng – Xương Giang (1427)** và **Hội thề Đông Quan (12/1427)**.\n- **Ý nghĩa:** Giành lại độc lập sau 20 năm đô hộ của nhà Minh, mở ra vương triều **Lê Sơ (1428 – 1527)**.',
        },
        {
          front: 'Cải cách hành chính của vua Lê Thánh Tông',
          back: '- **Thời gian:** Thời Hồng Đức (1460 – 1497).\n- **Trung ương:** Bãi bỏ Tể tướng, vua trực tiếp nắm quyền; lập **Lục bộ**, **Lục tự**, **Lục khoa** giám sát lẫn nhau.\n- **Địa phương:** Chia cả nước thành **13 đạo thừa tuyên** đứng đầu bởi **Tam ty** (Đô ty, Thừa ty, Hiến ty).\n- **Ý nghĩa:** Đưa nhà nước quân chủ tập quyền Đại Việt đạt đến đỉnh cao kỷ cương, hoàn chỉnh nhất.',
        },
        {
          front: 'Quốc triều hình luật (Luật Hồng Đức, 1483)',
          back: '- **Thời gian & Quy mô:** Ban hành **năm 1483**, gồm **722 điều**.\n- **Nội dung tiến bộ:** Bảo vệ chủ quyền quốc gia, nông nghiệp, trật tự xã hội và đặc biệt có nhiều điều bảo vệ **quyền lợi phụ nữ**, trẻ em, người già.\n- **Ý nghĩa:** Đỉnh cao của nền pháp luật phong kiến Việt Nam, mang tính dân tộc và nhân đạo sâu sắc.',
        },
        {
          front: 'Đại Việt sử ký toàn thư (1479) & Bia Tiến sĩ (1484)',
          back: '- **Năm 1479:** Sử thần **Ngô Sĩ Liên** hoàn thành **Đại Việt sử ký toàn thư** ghi chép từ Hồng Bàng đến 1427.\n- **Năm 1484:** Vua Lê Thánh Tông cho dựng **Bia Tiến sĩ** tại Văn Miếu – Quốc Tử Giám ghi danh người đỗ từ khoa 1442.\n- **Ý nghĩa:** Thể hiện chính sách **“Hiền tài là nguyên khí của quốc gia”**, di sản tư liệu thế giới được UNESCO ghi danh.',
        },
      ],
    },
    {
      title: 'Phong trào Tây Sơn & Vương triều Nguyễn (1771 – 1884)',
      description:
        'Bước ngoặt thống nhất đất nước cuối thế kỉ XVIII, thiết chế vương triều Nguyễn và cuộc kháng chiến chống Pháp giai đoạn 1858 – 1884.',
      cards: [
        {
          front: 'Khởi nghĩa Tây Sơn bùng nổ (1771)',
          back: '- **Mốc thời gian:** Mùa xuân **năm 1771**, tại **Tây Sơn thượng đạo** (Gia Lai).\n- **Lãnh đạo:** Ba anh em **Nguyễn Nhạc, Nguyễn Huệ, Nguyễn Lữ**.\n- **Khẩu hiệu & lực lượng:** Chống quyền thần Trương Phúc Loan và chính quyền Đàng Trong thối nát; **“lấy của người giàu chia cho người nghèo”**, được đông đảo nông dân Kinh và đồng bào dân tộc thiểu số ủng hộ.',
        },
        {
          front: 'Lật đổ chúa Nguyễn, chúa Trịnh & thống nhất bước đầu',
          back: '- **1777:** Lật đổ chính quyền **chúa Nguyễn** ở Đàng Trong.\n- **1786:** Nguyễn Huệ tiến quân ra Bắc với danh nghĩa **“Phù Lê diệt Trịnh”**, lật đổ chính quyền **chúa Trịnh**.\n- **Ý nghĩa:** Xóa bỏ tình trạng chia cắt Đàng Trong – Đàng Ngoài kéo dài hơn hai thế kỷ, đặt nền móng thống nhất đất nước.',
        },
        {
          front: 'Chiến thắng Rạch Gầm – Xoài Mút (1/1785)',
          back: '- **Bối cảnh:** Nguyễn Ánh cầu viện **5 vạn quân Xiêm** xâm lược Gia Định.\n- **Diễn biến:** Tháng **1/1785**, Nguyễn Huệ chọn đoạn sông Tiền từ **Rạch Gầm đến Xoài Mút** (Tiền Giang) bố trí mai phục, tiêu diệt gần hết quân Xiêm chỉ trong một trận.\n- **Ý nghĩa:** Đập tan âm mưu xâm lược của Xiêm, khẳng định thiên tài quân sự của Nguyễn Huệ.',
        },
        {
          front: 'Đại phá quân Thanh: Ngọc Hồi – Đống Đa (1789)',
          back: '- **Bối cảnh:** Cuối **1788**, Tôn Sĩ Nghị dẫn **29 vạn quân Thanh** (nhiều SGK ghi hơn 20 vạn quân chiến đấu) kéo vào Thăng Long theo cầu viện của Lê Chiêu Thống.\n- **Diễn biến:** Tháng 12/1788 Nguyễn Huệ lên ngôi **Quang Trung**, hành quân thần tốc ra Bắc; mùng **5 Tết Kỷ Dậu (1789)** đại phá **Ngọc Hồi – Đống Đa**.\n- **Ý nghĩa:** Quét sạch quân xâm lược, bảo vệ nền độc lập và toàn vẹn lãnh thổ dân tộc.',
        },
        {
          front: 'Chính sách tiến bộ của vua Quang Trung (1789 – 1792)',
          back: '- **Kinh tế:** Ban hành **Chiếu khuyến nông** phục hồi sản xuất, khôi phục thủ công nghiệp và thương nghiệp.\n- **Văn hóa – giáo dục:** Ban hành **Chiếu lập học**, đề cao **chữ Nôm** trong hành chính và học thuật.\n- **Quân sự – ngoại giao:** Củng cố quân đội tinh nhuệ, giữ hòa hiếu mềm dẻo với nhà Thanh nhưng kiên quyết bảo vệ chủ quyền.',
        },
        {
          front: 'Triều Nguyễn thành lập & Quốc hiệu Việt Nam – Đại Nam',
          back: '- **1802:** Nguyễn Ánh đánh bại Tây Sơn, lên ngôi hiệu **Gia Long**, lập **triều Nguyễn**, đóng đô tại **Phú Xuân (Huế)**.\n- **1804:** Đặt quốc hiệu là **Việt Nam**.\n- **1838 – 1839:** Vua **Minh Mạng** ban dụ (1838) và chính thức dùng quốc hiệu **Đại Nam** (1839).\n- **Ý nghĩa:** Thống nhất lãnh thổ liền một dải từ Ải Nam Quan đến mũi Cà Mau.',
        },
        {
          front: 'Cải cách hành chính của vua Minh Mạng (nửa đầu TK XIX)',
          back: '- **Trung ương:** Thành lập **Nội các** (1829) và **Cơ mật viện** (1834), tăng cường quyền điều hành trực tiếp của hoàng đế.\n- **Địa phương (1831 – 1832):** Bãi bỏ Bắc Thành và Gia Định Thành, chia cả nước thành **30 tỉnh và 1 phủ Thừa Thiên**.\n- **Ý nghĩa:** Hoàn thiện bộ máy tập quyền thống nhất trên toàn quốc, nâng cao hiệu lực quản lý lãnh thổ.',
        },
        {
          front: 'Chính sách đối ngoại & Biển đảo thời Nguyễn',
          back: '- **Biển đảo:** Duy trì và củng cố hoạt động của **Đội Hoàng Sa** và **đội Bắc Hải** đo đạc thủy trình, cắm mốc, khẳng định chủ quyền với Hoàng Sa và Trường Sa.\n- **Hạn chế:** Chính sách **“bế quan tỏa cảng”**, cấm đạo và khước từ các đề nghị cải cách khiến đất nước tụt hậu trước làn sóng xâm lược phương Tây.',
        },
        {
          front: 'Pháp nổ súng xâm lược tại Đà Nẵng (1858)',
          back: '- **Mốc thời gian:** Ngày **1/9/1858**, liên quân **Pháp – Tây Ban Nha** nổ súng tấn công bán đảo **Sơn Trà (Đà Nẵng)**.\n- **Chống trả:** Quân dân ta dưới sự chỉ huy của **Nguyễn Tri Phương** lập phòng tuyến, làm thất bại kế hoạch “đánh nhanh thắng nhanh” của Pháp.\n- **Hệ quả:** Pháp phải chuyển hướng đánh vào Gia Định (**1859**).',
        },
        {
          front: 'Kháng chiến nhân dân & các hiệp ước bất bình đẳng',
          back: '- **Nhân dân kháng Pháp:** Tiêu biểu có **Trương Định** (Gò Công), **Nguyễn Trung Trực** (đốt tàu Espérance 1861), **Nguyễn Hữu Huân**.\n- **Hiệp ước triều đình ký:** **Nhâm Tuất (1862)** nhượng 3 tỉnh miền Đông Nam Kỳ; **Giáp Tuất (1874)** thừa nhận Pháp chiếm cả 6 tỉnh Nam Kỳ.\n- **Ý nghĩa:** Phản ánh mâu thuẫn giữa tinh thần kiên cường của nhân dân với đường lối chủ hòa của triều đình.',
        },
        {
          front: 'Hiệp ước Harmand (1883) & Patenôtre (1884)',
          back: '- **Bối cảnh:** Pháp đánh chiếm Bắc Kỳ lần 2 (**1882**, Hoàng Diệu tuẫn tiết) và tấn công cửa biển Thuận An (**8/1883**).\n- **1883:** Ký **Hiệp ước Hác-măng (Harmand)**.\n- **6/6/1884:** Ký **Hiệp ước Pa-tơ-nốt (Patenôtre)** thừa nhận quyền bảo hộ của Pháp trên toàn cõi, chia nước ta thành **3 kỳ** (Bắc – Trung – Nam Kỳ), biến Việt Nam thành thuộc địa nửa phong kiến.',
        },
      ],
    },
    {
      title: 'Cách mạng Tháng Tám & Kháng chiến chống Pháp (1945 – 1954)',
      description:
        'Hành trình giành độc lập mùa thu 1945 và 9 năm trường kỳ kháng chiến kết thúc bằng chiến thắng Điện Biên Phủ và Hiệp định Genève.',
      cards: [
        {
          front: 'Thời cơ "ngàn năm có một" của Cách mạng Tháng Tám 1945',
          back: '- **9/3/1945:** Nhật đảo chính Pháp, Đảng phát động **cao trào kháng Nhật cứu nước**.\n- **Giữa 8/1945:** Nhật đầu hàng Đồng minh không điều kiện (**15/8/1945**), quân Nhật ở Đông Dương rệu rã, chính phủ Trần Trọng Kim hoang mang.\n- **Ý nghĩa:** Tạo thời cơ khách quan thuận lợi để toàn dân **Tổng khởi nghĩa** trước khi quân Đồng minh vào giải giáp.',
        },
        {
          front: 'Quân lệnh số 1 & Quốc dân Đại hội Tân Trào (8/1945)',
          back: '- **13/8/1945:** Ủy ban Khởi nghĩa toàn quốc ban bố **Quân lệnh số 1**, phát lệnh Tổng khởi nghĩa.\n- **14 – 15/8:** Hội nghị toàn quốc của Đảng tại Tân Trào quyết định tổng khởi nghĩa.\n- **16 – 17/8/1945:** **Quốc dân Đại hội Tân Trào** thông qua 10 chính sách Việt Minh, cử **Ủy ban Dân tộc Giải phóng Việt Nam** do Hồ Chí Minh làm Chủ tịch.',
        },
        {
          front: 'Ba mốc khởi nghĩa quyết định (19 – 25/8/1945)',
          back: '- **19/8/1945:** Giành chính quyền tại **Hà Nội**.\n- **23/8/1945:** Giành chính quyền tại **Huế**.\n- **25/8/1945:** Giành chính quyền tại **Sài Gòn**.\n- **Ý nghĩa:** Thắng lợi nhanh chóng ở 3 đô thị lớn làm sụp đổ hoàn toàn hệ thống chính quyền cũ; **30/8/1945**, vua Bảo Đại thoái vị.',
        },
        {
          front: 'Tuyên ngôn Độc lập (2/9/1945)',
          back: '- **Sự kiện:** Tại Quảng trường **Ba Đình (Hà Nội)**, Chủ tịch **Hồ Chí Minh** đọc **Tuyên ngôn Độc lập**, khai sinh nước **Việt Nam Dân chủ Cộng hòa**.\n- **Ý nghĩa:** Chấm dứt gần 80 năm thống trị thực dân Pháp và chế độ quân chủ phong kiến, mở ra kỷ nguyên độc lập, tự do.',
        },
        {
          front: 'Tình thế "Ngàn cân treo sợi tóc" (1945 – 1946)',
          back: '- **Thù trong giặc ngoài:** Quân Tưởng ở miền Bắc, quân Anh – Pháp ở miền Nam.\n- **Khó khăn nội tại:** **Giặc đói** (nạn đói 1945 cướp đi ~2 triệu người), **giặc dốt** (hơn 90% dân số mù chữ), ngân quỹ trống rỗng.\n- **Đối sách:** Tổng tuyển cử (**6/1/1946**), Bình dân học vụ, Tuần lễ Vàng, ngoại giao **“Dĩ bất biến, ứng vạn biến”** và Hiệp định Sơ bộ (**6/3/1946**).',
        },
        {
          front: 'Toàn quốc kháng chiến bùng nổ (19/12/1946)',
          back: '- **Nguyên nhân:** Thực dân Pháp liên tục bội ước, khiêu khích ở Hải Phòng, Lạng Sơn, Hà Nội.\n- **Sự kiện:** Đêm **19/12/1946**, Chủ tịch Hồ Chí Minh ra **Lời kêu gọi toàn quốc kháng chiến** (*“Chúng ta thà hy sinh tất cả, chứ nhất định không chịu mất nước...”*).\n- **Đường lối:** Kháng chiến **toàn dân, toàn diện, trường kỳ, tự lực cánh sinh**.',
        },
        {
          front: 'Chiến dịch Việt Bắc Thu – Đông 1947',
          back: '- **Mốc thời gian:** Tháng **10 – 12/1947**.\n- **Mục tiêu Pháp:** Bao vây, tiêu diệt cơ quan đầu não kháng chiến tại Việt Bắc nhằm đánh nhanh thắng nhanh.\n- **Kết quả:** Ta bẻ gãy hai gọng kìm (Sông Lô – Đoan Hùng, đường số 4), bảo toàn căn cứ địa.\n- **Ý nghĩa:** Buộc Pháp chuyển sang chiến lược **“đánh lâu dài”**.',
        },
        {
          front: 'Chiến dịch Biên giới Thu – Đông 1950',
          back: '- **Mốc thời gian:** Tháng **9 – 10/1950**, mở màn bằng trận **Đông Khê**.\n- **Kết quả:** Giải phóng dải biên giới Việt – Trung dài ~750 km, phá thế bao vây cô lập căn cứ Việt Bắc.\n- **Ý nghĩa:** Quân ta giành được **quyền chủ động chiến lược** trên chiến trường chính Bắc Bộ.',
        },
        {
          front: 'Cuộc Tiến công chiến lược Đông – Xuân 1953 – 1954',
          back: '- **Bối cảnh:** Pháp thực hiện **kế hoạch Nava** nhằm xoay chuyển cục diện trong 18 tháng.\n- **Đối sách ta:** Phân tán lực lượng địch ra 5 nơi (Lai Châu, Trung Lào, Hạ Lào, Tây Nguyên, Điện Biên Phủ).\n- **Ý nghĩa:** Làm phá sản bước đầu kế hoạch Nava, đẩy Pháp vào thế bị động trên khắp chiến trường.',
        },
        {
          front: 'Chiến dịch Điện Biên Phủ (13/3 – 7/5/1954)',
          back: '- **Chỉ huy & phương châm:** Đại tướng **Võ Nguyên Giáp**, chuyển từ “đánh nhanh thắng nhanh” sang **“đánh chắc, tiến chắc”**.\n- **3 đợt tiến công:** Đợt 1 (13 – 17/3: Him Lam, Độc Lập, Bản Kéo); Đợt 2 (30/3 – 26/4: đồi phía Đông, A1, sân bay); Đợt 3 (1/5 – 7/5: bắt sống tướng **De Castries**).\n- **Ý nghĩa:** Thắng lợi **“lừng lẫy năm châu, chấn động địa cầu”**, giáng đòn quyết định vào chủ nghĩa thực dân cũ.',
        },
        {
          front: 'Hiệp định Genève về Đông Dương (21/7/1954)',
          back: '- **Nội dung chính:** Các nước cam kết tôn trọng **độc lập, chủ quyền, thống nhất và toàn vẹn lãnh thổ** của Việt Nam, Lào, Campuchia.\n- **Giới tuyến:** Lấy **vĩ tuyến 17** (sông Bến Hải) làm giới tuyến quân sự tạm thời; dự kiến tổng tuyển cử thống nhất sau 2 năm (**7/1956**).\n- **Ý nghĩa:** Kết thúc thắng lợi cuộc kháng chiến chống Pháp; miền Bắc hoàn toàn giải phóng tiến lên CNXH.',
        },
      ],
    },
    {
      title: 'Kháng chiến chống Mỹ & Đại thắng Mùa Xuân 1975 (1954 – 1975)',
      description:
        'Quá trình đánh bại lần lượt các chiến lược chiến tranh của Mỹ, kết hợp tiền tuyến và hậu phương đi đến ngày thống nhất non sông.',
      cards: [
        {
          front: 'Tình hình Việt Nam sau Hiệp định Genève (1954)',
          back: '- **Đặc điểm lớn nhất:** Đất nước **tạm thời bị chia cắt** thành 2 miền với 2 chế độ khác nhau.\n- **Miền Bắc:** Hoàn toàn giải phóng, tiến hành cải cách ruộng đất và xây dựng CNXH – làm **hậu phương lớn**.\n- **Miền Nam:** Mỹ dựng chính quyền Ngô Đình Diệm, phá hoại hiệp định – làm **tiền tuyến lớn**.',
        },
        {
          front: 'Phong trào Đồng khởi (1959 – 1960)',
          back: '- **Cơ sở:** Nghị quyết **15** của Đảng (**1/1959**) cho phép dùng bạo lực cách mạng.\n- **Tiêu biểu:** Khởi nghĩa bùng nổ mạnh mẽ ở **Bến Tre (17/1/1960)** do Nguyễn Thị Định lãnh đạo.\n- **Ý nghĩa:** Chuyển cách mạng miền Nam từ **thế giữ gìn lực lượng sang thế tiến công**; dẫn đến thành lập **Mặt trận Dân tộc Giải phóng miền Nam Việt Nam (20/12/1960)**.',
        },
        {
          front: 'Đánh bại chiến lược "Chiến tranh đặc biệt" (1961 – 1965)',
          back: '- **Bản chất:** “Dùng người Việt đánh người Việt”, dựa vào cố vấn – vũ khí Mỹ và quốc sách **“ấp chiến lược”**.\n- **Chiến thắng tiêu biểu:** **Ấp Bắc (2/1/1963)** khẳng định khả năng đánh thắng; sau đó là **Bình Giã, Ba Gia, Đồng Xoài**.\n- **Kết cục:** Phá sản hoàn toàn vào giữa năm 1965.',
        },
        {
          front: 'Đánh bại "Chiến tranh cục bộ" (1965 – 1968)',
          back: '- **Bản chất:** Mỹ ồ ạt đưa **quân viễn chinh Mỹ** và quân đồng minh trực tiếp tham chiến ở miền Nam, mở rộng **chiến tranh phá hoại miền Bắc lần 1**.\n- **Chiến thắng lớn:** **Vạn Tường (8/1965)**, đánh bại 2 cuộc phản công mùa khô (1965 – 1966, 1966 – 1967).\n- **Hệ quả:** Đẩy Mỹ dần lún sâu vào thế bị động trên chiến trường.',
        },
        {
          front: 'Tổng tiến công và nổi dậy Xuân Mậu Thân (1968)',
          back: '- **Mốc thời gian:** Đêm 30 rạng 31/1/1968 đồng loạt đánh vào **4/6 thành phố lớn**, 37/44 thị xã và cơ quan đầu não tại Sài Gòn.\n- **Ý nghĩa:** Làm lung lay ý chí xâm lược của Mỹ, buộc Mỹ tuyên bố **“phi Mỹ hóa”**, chấm dứt ném bom miền Bắc không điều kiện và chấp nhận đàm phán tại **Paris**.',
        },
        {
          front: 'Đánh bại "Việt Nam hóa chiến tranh" (1969 – 1973)',
          back: '- **Bản chất:** Mỹ từng bước rút quân bộ, tăng cường quân đội Sài Gòn kết hợp ngoại giao nước lớn.\n- **Chiến thắng:** Phối hợp Việt – Lào đánh bại **Đường 9 – Nam Lào (1971)**; **Cuộc Tiến công chiến lược 1972** (Quảng Trị, Tây Nguyên, Đông Nam Bộ).\n- **Ý nghĩa:** Buộc Mỹ phải **“Mỹ hóa” trở lại** chiến tranh và leo thang đánh phá miền Bắc lần 2.',
        },
        {
          front: '12 ngày đêm "Điện Biên Phủ trên không" (12/1972)',
          back: '- **Mốc thời gian:** **18 – 29/12/1972**, Mỹ huy động máy bay chiến lược **B-52** rải thảm Hà Nội, Hải Phòng.\n- **Kết quả:** Quân dân miền Bắc bắn rơi **81 máy bay** (trong đó có **34 máy bay B-52**).\n- **Ý nghĩa:** Đập tan cuộc tập kích chiến lược đường không, buộc Mỹ phải quay lại bàn đàm phán và ký **Hiệp định Paris**.',
        },
        {
          front: 'Hiệp định Paris (27/1/1973)',
          back: '- **Nội dung chính:** Mỹ công nhận độc lập, chủ quyền, thống nhất và toàn vẹn lãnh thổ của Việt Nam; **rút hết quân Mỹ và đồng minh** về nước trong 60 ngày.\n- **Ý nghĩa:** Đạt mục tiêu chiến lược **“đánh cho Mỹ cút”**, tạo so sánh lực lượng hoàn toàn có lợi để tiến tới **“đánh cho ngụy nhào”**.',
        },
        {
          front: 'Chiến dịch Tây Nguyên & Huế – Đà Nẵng (3/1975)',
          back: '- **Tây Nguyên (4 – 24/3/1975):** Mở màn đánh nghi binh, then chốt tại **Buôn Ma Thuột (10/3)** → chuyển từ tiến công chiến lược sang **Tổng tiến công chiến lược**.\n- **Huế – Đà Nẵng (21 – 29/3/1975):** Giải phóng **Huế (26/3)** và **Đà Nẵng (29/3)**.\n- **Ý nghĩa:** Làm tan rã toàn bộ phòng tuyến miền Trung, tạo thời cơ giải phóng Sài Gòn trước mùa mưa.',
        },
        {
          front: 'Chiến dịch Hồ Chí Minh lịch sử (26 – 30/4/1975)',
          back: '- **Phương châm:** **“Thần tốc, thần tốc hơn nữa; táo bạo, táo bạo hơn nữa”**.\n- **5 cánh quân:** Tiến công đồng loạt vào các mục tiêu trọng yếu của Sài Gòn; **11h30 ngày 30/4/1975**, cờ cách mạng tung bay trên nóc **Dinh Độc Lập**; **2/5/1975** giải phóng hoàn toàn miền Nam.\n- **Ý nghĩa:** Kết thúc 21 năm kháng chiến chống Mỹ, thống nhất đất nước về mặt lãnh thổ.',
        },
        {
          front: 'Đường Hồ Chí Minh – Hậu phương lớn chi viện tiền tuyến',
          back: '- **Hai tuyến chiến lược:** Đường **Trường Sơn** (bộ, thành lập **19/5/1959**) và Đường Hồ Chí Minh trên **biển** (**Đoàn tàu Không số**).\n- **Vai trò:** Vận chuyển lương thực, vũ khí, bộ đội xuyên suốt kháng chiến với tinh thần *“Thóc không thiếu một cân, quân không thiếu một người”*.\n- **Ý nghĩa:** Minh chứng sống động cho sức mạnh kết hợp hậu phương miền Bắc – tiền tuyến miền Nam.',
        },
      ],
    },
    {
      title: 'Văn minh Cổ đại Phương Đông & Phương Tây',
      description:
        'Những thành tựu rực rỡ của văn minh Ai Cập, Lưỡng Hà, Ấn Độ, Trung Hoa và Hy Lạp – La Mã theo SGK Lịch sử 10 GDPT 2018.',
      cards: [
        {
          front: 'Điều kiện hình thành văn minh phương Đông cổ đại',
          back: '- **Địa lý:** Nằm trên lưu vực các con sông lớn (**Nin, Ti-gơ & Ơ-phơ-rát, Ấn & Hằng, Hoàng Hà & Trường Giang**).\n- **Kinh tế & Xã hội:** Nông nghiệp trồng lúa, cần **trị thủy** → sớm hình thành nhà nước **quân chủ chuyên chế trung ương tập quyền**.\n- **Ý nghĩa:** Là cái nôi đầu tiên của văn minh nhân loại.',
        },
        {
          front: 'Văn minh Ai Cập cổ đại (sông Nin)',
          back: '- **Chính trị:** Nhà nước đứng đầu là **Pharaông**.\n- **Thành tựu:** Chữ **tượng hình** viết trên giấy **Papyrus**, số học/hình học (hệ thập phân, π ≈ 3,16), kỹ thuật **ướp xác**, **Kim tự tháp** và tượng Nhân sư.\n- **Ý nghĩa:** Để lại di sản kiến trúc, khoa học trường tồn suốt nhiều thiên niên kỉ.',
        },
        {
          front: 'Văn minh Lưỡng Hà cổ đại (Ti-gơ – Ơ-phơ-rát)',
          back: '- **Pháp luật:** **Bộ luật Hammurabi** – bộ luật thành văn cổ tiêu biểu của thế giới.\n- **Thành tựu:** Chữ **hình nêm** khắc trên thẻ đất sét nung, hệ đếm **cơ số 60** (1 giờ = 60 phút, vòng tròn 360°), tháp đền Ziggurat, **Vườn treo Babylon**.\n- **Ý nghĩa:** Đóng góp nền tảng cho toán học, thiên văn và pháp luật nhân loại.',
        },
        {
          front: 'Văn minh Ấn Độ cổ – trung đại',
          back: '- **Xã hội & Tôn giáo:** Chế độ đẳng cấp **Varna**; cái nôi của **Ấn Độ giáo** và **Phật giáo**.\n- **Thành tựu:** Chữ **Phạn (Sanskrit)**, sáng tạo **hệ chữ số** (đặc biệt là **số 0**), sử thi **Mahabharata** & **Ramayana**, kiến trúc đền núi và cột đá Asoka.\n- **Ý nghĩa:** Ảnh hưởng sâu rộng tới văn hóa, tôn giáo Đông Nam Á và thế giới.',
        },
        {
          front: 'Tứ đại phát minh & Tư tưởng Trung Hoa cổ – trung đại',
          back: '- **Tứ đại phát minh kỹ thuật:** **Làm giấy, Nghề in, La bàn, Thuốc súng**.\n- **Tư tưởng & Sử học:** **Nho giáo** (Khổng Tử), **Đạo giáo** (Lão Tử), **Pháp gia** (Hàn Phi Tử); bộ **Sử ký** của Tư Mã Thiên.\n- **Chữ viết:** Phát triển từ chữ **Giáp cốt** đến Khải thư.\n- **Ý nghĩa:** Thúc đẩy mạnh mẽ khoa học – hàng hải và văn hóa khu vực Đông Á.',
        },
        {
          front: 'Điều kiện hình thành văn minh Hy Lạp – La Mã',
          back: '- **Địa lý:** Ven **Địa Trung Hải**, bán đảo nhiều đồi núi, bờ biển khúc khuỷu với nhiều cảng biển tự nhiên.\n- **Kinh tế:** **Thủ công nghiệp và thương nghiệp hàng hải** giữ vai trò chủ đạo.\n- **Thể chế:** Các **thành bang (polis)** như Athens (dân chủ chủ nô), Sparta; La Mã phát triển từ cộng hòa sang đế chế.',
        },
        {
          front: 'Bảng chữ cái Hy Lạp – La-tinh & Lịch pháp',
          back: '- **Chữ viết:** Người Hy Lạp hoàn thiện **bảng chữ cái ghi âm** (24 chữ cái); người La Mã phát triển thành **chữ La-tinh (Latin)**.\n- **Lịch pháp:** Xây dựng **Dương lịch** (lịch Julian) dựa trên chu kỳ Trái Đất quay quanh Mặt Trời.\n- **Ý nghĩa:** Nền tảng hệ chữ viết và lịch pháp phổ biến nhất thế giới hiện đại.',
        },
        {
          front: 'Triết học & Khoa học tự nhiên Hy Lạp – La Mã',
          back: '- **Triết học:** Các triết gia lớn **Socrates, Plato, Aristotle**.\n- **Toán & Vật lý:** **Thales, Pythagoras, Euclid, Archimedes**.\n- **Y học:** **Hippocrates** – “cha đẻ y học phương Tây” với lời thề đạo đức nghề y.\n- **Ý nghĩa:** Đặt nền móng cho tư duy duy lý và khoa học thực nghiệm phương Tây.',
        },
        {
          front: 'Kiến trúc, Văn học & Olympic cổ đại',
          back: '- **Kiến trúc:** Đền **Parthenon** (Athens), đấu trường **Colosseum** (Rome), cầu dẫn nước và đường lát đá La Mã.\n- **Văn học:** Sử thi **Iliad** và **Odyssey** (Homer), kịch nghệ bi – hài kịch.\n- **Thể thao:** Khai sinh **Đại hội Olympic cổ đại** (776 TCN).\n- **Ý nghĩa:** Định hình chuẩn mực thẩm mỹ cổ điển và tinh thần hòa bình thể thao.',
        },
        {
          front: 'So sánh văn minh Phương Đông & Phương Tây cổ đại',
          back: '- **Kinh tế:** Phương Đông gắn với **nông nghiệp lưu vực sông**; Phương Tây thiên về **thương nghiệp hàng hải**.\n- **Thể chế:** Phương Đông **quân chủ chuyên chế**; Phương Tây có **dân chủ chủ nô** / cộng hòa.\n- **Khoa học:** Phương Đông nặng tính thực dụng kinh nghiệm; Phương Tây sớm hình thành **định lý – hệ thống lý thuyết**.',
        },
        {
          front: 'Nền dân chủ Athens cổ đại: Giá trị & Hạn chế',
          back: '- **Giá trị:** Công dân tự do trực tiếp tham gia **Đại hội nhân dân**, bầu cử và giám sát quyền lực (đỉnh cao thời Pericles TK V TCN).\n- **Hạn chế:** Chỉ dành cho công dân nam tự do; **loại trừ phụ nữ, kiều dân và nô lệ**.\n- **Ý nghĩa:** Nguồn cảm hứng lịch sử cho tư tưởng dân chủ và nhà nước pháp quyền sau này.',
        },
      ],
    },
    {
      title: 'Cách mạng Công nghiệp & Hai cuộc Chiến tranh Thế giới',
      description:
        'Tiến trình công nghiệp hóa từ 1.0 đến 4.0 cùng nguyên nhân, bước ngoặt và hệ quả của Thế chiến I và II.',
      cards: [
        {
          front: 'Cách mạng Công nghiệp lần thứ nhất (1.0)',
          back: '- **Mốc thời gian:** Giữa **TK XVIII – đầu TK XIX**, khởi phát tại **Anh**.\n- **Đặc trưng cốt lõi:** **Cơ giới hóa** bằng năng lượng **nước và hơi nước**.\n- **Phát minh tiêu biểu:** Máy kéo sợi Jenny, **máy hơi nước của James Watt (1784)**, đầu máy xe lửa, tàu thủy hơi nước.\n- **Tác động:** Chuyển từ lao động thủ công sang máy móc, hình thành giai cấp tư sản và vô sản công nghiệp.',
        },
        {
          front: 'Cách mạng Công nghiệp lần thứ hai (2.0)',
          back: '- **Mốc thời gian:** **Nửa cuối TK XIX – đầu TK XX** (trước 1914).\n- **Đặc trưng cốt lõi:** **Điện khí hóa** và **dây chuyền sản xuất hàng loạt**.\n- **Phát minh tiêu biểu:** Động cơ đốt trong, bóng đèn điện, điện thoại, ô tô (dây chuyền Ford), luyện thép và hóa chất.\n- **Tác động:** Năng suất lao động tăng vọt, thúc đẩy chủ nghĩa tư bản chuyển sang giai đoạn độc quyền.',
        },
        {
          front: 'Cách mạng Công nghiệp lần thứ ba (3.0)',
          back: '- **Mốc thời gian:** Từ **nửa sau TK XX** (thập niên 1960 trở đi).\n- **Đặc trưng cốt lõi:** **Tự động hóa**, điện tử và công nghệ thông tin (số hóa).\n- **Phát minh tiêu biểu:** **Transistor, vi mạch (IC), máy tính cá nhân, Internet**, năng lượng nguyên tử, chinh phục vũ trụ.\n- **Tác động:** Mở ra kỷ nguyên thông tin và kinh tế tri thức toàn cầu.',
        },
        {
          front: 'Cách mạng Công nghiệp lần thứ tư (4.0)',
          back: '- **Mốc thời gian:** Từ **đầu TK XXI đến nay**.\n- **Đặc trưng cốt lõi:** Kết hợp giữa **vật lý, kỹ thuật số và công nghệ sinh học**.\n- **Công nghệ trụ cột:** **Trí tuệ nhân tạo (AI), Internet vạn vật (IoT), Dữ liệu lớn (Big Data), điện toán đám mây, in 3D**, công nghệ gen.\n- **Tác động:** Tạo ra nhà máy thông minh, chuyển đổi số toàn diện nhưng đặt ra thách thức việc làm và an ninh mạng.',
        },
        {
          front: 'Nguyên nhân Chiến tranh Thế giới thứ nhất (1914 – 1918)',
          back: '- **Nguyên nhân sâu xa:** Sự phát triển không đều giữa các đế quốc (Anh, Pháp so với Đức, Áo – Hung), tranh giành **thuộc địa và thị trường**.\n- **Hai khối đối lập:** **Phe Hiệp ước** (Anh, Pháp, Nga) và **Phe Liên minh** (Đức, Áo – Hung, Italia).\n- **Duyên cớ:** Vụ ám sát Thái tử Áo – Hung tại **Sarajevo (28/6/1914)**.',
        },
        {
          front:
            'Hệ quả Chiến tranh Thế giới thứ nhất & Trật tự Versailles – Washington',
          back: '- **Thiệt hại:** Khoảng 10 triệu người chết, kinh tế châu Âu kiệt quệ; **đế quốc Đức, Áo – Hung, Nga, Ottoman** sụp đổ.\n- **Bước ngoặt:** Cách mạng tháng Mười Nga (**1917**) thành công.\n- **Trật tự mới:** Hình thành **Hệ thống Versailles – Washington (1919 – 1922)** và thành lập **Hội Quốc Liên** nhưng chứa đựng mâu thuẫn sâu sắc dẫn tới Thế chiến II.',
        },
        {
          front: 'Nguyên nhân Chiến tranh Thế giới thứ hai (1939 – 1945)',
          back: '- **Sâu xa:** Mâu thuẫn giữa các nước đế quốc sau 1919 và hậu quả cuộc **Khủng hoảng kinh tế 1929 – 1933** làm trỗi dậy **chủ nghĩa phát xít** (Đức, Italia, Nhật).\n- **Chính sách nhân nhượng:** Anh, Pháp nhượng bộ Đức (**Hiệp ước Munich 1938**).\n- **Mở màn:** **1/9/1939**, phát xít Đức tấn công **Ba Lan**; 3/9 Anh và Pháp tuyên chiến.',
        },
        {
          front: 'Khối Đồng minh chống phát xít hình thành (1941 – 1942)',
          back: '- **1941:** Đức tấn công Liên Xô (**22/6/1941**); Nhật đánh **Trân Châu Cảng (7/12/1941)** kéo Mỹ vào cuộc.\n- **1/1/1942:** Đại diện **26 quốc gia** ký **Tuyên bố Liên hợp quốc**, chính thức thành lập **Khối Đồng minh chống phát xít** với trụ cột Liên Xô – Mỹ – Anh.\n- **Ý nghĩa:** Tập hợp sức mạnh toàn cầu đánh bại phe Trục phát xít.',
        },
        {
          front: 'Ba trận đánh tạo bước ngoặt Thế chiến II (1942 – 1943)',
          back: '- **Midway (6/1942):** Hải quân Mỹ đánh thiệt hại nặng hạm đội Nhật ở Thái Bình Dương.\n- **El Alamein (10/1942):** Anh – Mỹ giành thế chủ động tại mặt trận Bắc Phi.\n- **Stalingrad (11/1942 – 2/1943):** Hồng quân Liên Xô tiêu diệt/bắt sống tập đoàn quân Đức – **bước ngoặt quan trọng nhất** buộc phe phát xít chuyển sang phòng ngự.',
        },
        {
          front: 'Kết cục Chiến tranh Thế giới thứ hai (1945)',
          back: '- **Châu Âu:** Đức đầu hàng vô điều kiện (**9/5/1945** theo giờ Moscow).\n- **Châu Á – Thái Bình Dương:** Mỹ ném 2 bom nguyên tử xuống Hiroshima (6/8) và Nagasaki (9/8); Liên Xô đánh tan đạo quân Quan Đông của Nhật; Nhật đầu hàng (**15/8**, ký văn kiện **2/9/1945**).\n- **Hệ quả:** Hơn 60 triệu người thiệt mạng; **chủ nghĩa phát xít bị tiêu diệt** hoàn toàn.',
        },
        {
          front: 'Tác động lịch sử của Hai cuộc Thế chiến đến Việt Nam',
          back: '- **Sau Thế chiến I:** Thực dân Pháp tăng cường **khai thác thuộc địa lần 2**; phong trào yêu nước chuyển dần sang khuynh hướng vô sản (Nguyễn Ái Quốc).\n- **Cuối Thế chiến II:** Nhật đầu hàng Đồng minh (**15/8/1945**) tạo **thời cơ vàng** để nhân dân ta tiến hành thắng lợi **Cách mạng Tháng Tám 1945**.',
        },
      ],
    },
    {
      title: 'Chiến tranh Lạnh, Liên Hợp Quốc & Toàn cầu hóa (1945 – nay)',
      description:
        'Trật tự thế giới hai cực Ianta, vai trò Liên Hợp Quốc, ASEAN, xu thế đa cực và hội nhập toàn cầu hóa theo SGK Lịch sử 12 GDPT 2018.',
      cards: [
        {
          front: 'Hội nghị Ianta (2/1945) & Trật tự Hai cực',
          back: '- **Thời gian & Thành phần:** **4 – 11/2/1945**, gồm Liên Xô (Stalin), Mỹ (Roosevelt), Anh (Churchill).\n- **Quyết định chính:** Tiêu diệt tận gốc phát xít, thành lập **Liên hợp quốc**, thỏa thuận phân chia phạm vi ảnh hưởng giữa hai cực **Xô – Mỹ**.\n- **Ý nghĩa:** Đặt nền móng cho **Trật tự thế giới hai cực Ianta** chi phối quan hệ quốc tế hơn 4 thập niên.',
        },
        {
          front: 'Quá trình thành lập Liên Hợp Quốc (1945)',
          back: '- **1/1/1942:** Tuyên bố Liên hợp quốc (26 nước).\n- **25/4 – 26/6/1945:** Hội nghị **San Francisco** thông qua **Hiến chương Liên hợp quốc**.\n- **24/10/1945:** Hiến chương có hiệu lực – **Ngày thành lập chính thức của Liên hợp quốc**.\n- **Mục tiêu:** Duy trì hòa bình, an ninh quốc tế; thúc đẩy hợp tác phát triển và bảo vệ quyền con người.',
        },
        {
          front: 'Các cơ quan chính & Vai trò của Liên Hợp Quốc',
          back: '- **6 cơ quan chính:** Đại hội đồng, **Hội đồng Bảo an** (5 ủy viên thường trực có quyền phủ quyết: Mỹ, Nga/Liên Xô, Anh, Pháp, Trung Quốc), Ban Thư ký, Hội đồng Kinh tế – Xã hội, Tòa án Quốc tế, Hội đồng Quản thác.\n- **Việt Nam:** Gia nhập Liên hợp quốc **ngày 20/9/1977** và nhiều lần được bầu làm Ủy viên không thường trực HĐBA.',
        },
        {
          front: 'Nguyên nhân & Dấu mốc mở đầu Chiến tranh Lạnh (1947)',
          back: '- **Nguyên nhân:** Đối lập sâu sắc về **mục tiêu chiến lược và ý thức hệ** giữa Mỹ (TBCN) và Liên Xô (XHCN).\n- **Mốc mở đầu:** **Học thuyết Truman (3/1947)**, Kế hoạch **Marshall (6/1947)**; hai khối quân sự đối lập **NATO (1949)** và **Tổ chức Hiệp ước Warszawa (1955)**.\n- **Đặc trưng:** Đối đầu không trực tiếp giao chiến nhưng chạy đua vũ trang và chiến tranh cục bộ.',
        },
        {
          front: 'Những điểm nóng tiêu biểu trong Chiến tranh Lạnh',
          back: '- **Khủng hoảng Berlin (1948 – 1949)** & dựng **Bức tường Berlin (1961)**.\n- **Chiến tranh Triều Tiên (1950 – 1953)**.\n- **Khủng hoảng tên lửa Cuba (1962)** – đưa thế giới đến sát bờ vực chiến tranh hạt nhân.\n- **Chiến tranh Việt Nam (1954 – 1975)** – cuộc chiến tranh cục bộ dài và khốc liệt nhất.',
        },
        {
          front: 'Xu thế hòa hoãn Đông – Tây (đầu thập niên 1970)',
          back: '- **Nguyên nhân:** Gánh nặng chạy đua vũ trang và cạnh tranh kinh tế từ Tây Âu, Nhật Bản.\n- **Sự kiện chính:** Hiệp ước **ABM & SALT-1 (1972)** giữa Mỹ và Liên Xô; **Hiệp ước Helsinki (1975)** về an ninh và hợp tác châu Âu.\n- **Ý nghĩa:** Giảm căng thẳng trực tiếp, mở đường cho đối thoại Xô – Mỹ.',
        },
        {
          front: 'Hội nghị Malta (12/1989) & Bức tường Berlin sụp đổ',
          back: '- **11/1989:** **Bức tường Berlin** sụp đổ – biểu tượng chia cắt Đông – Tây biến mất.\n- **12/1989:** Tại đảo **Malta**, **M. Gorbachev** và **G. H. W. Bush** cùng **tuyên bố chấm dứt Chiến tranh Lạnh**.\n- **Ý nghĩa:** Khép lại hơn 40 năm đối đầu gay gắt giữa hai phe tư bản và xã hội chủ nghĩa.',
        },
        {
          front: 'Liên Xô tan rã (12/1991) & Sụp đổ Trật tự Ianta',
          back: '- **Mốc thời gian:** **Tháng 12/1991**, Liên bang Cộng hòa XHCN Xô viết tan rã sau 74 năm tồn tại.\n- **Ý nghĩa quốc tế:** Đánh dấu sự **chấm dứt hoàn toàn Trật tự thế giới hai cực Ianta**.\n- **Chuyển dịch:** Quan hệ quốc tế bước sang thời kỳ sau Chiến tranh Lạnh với nhiều cơ hội và thách thức mới.',
        },
        {
          front: 'Xu thế Đa cực & Các trung tâm quyền lực mới',
          back: '- **Khái niệm đa cực:** Trạng thái địa – chính trị toàn cầu không còn do một hay hai siêu cường chi phối tuyệt đối.\n- **Các trung tâm nổi bật:** Mỹ, **Trung Quốc**, **EU**, **Liên bang Nga**, **Nhật Bản**, **Ấn Độ** cùng vai trò tăng lên của các nước đang phát triển (BRICS, G20).\n- **Xu thế chủ đạo:** Hòa bình, đối thoại, hợp tác và **lấy phát triển kinh tế làm trọng tâm**.',
        },
        {
          front: 'Hiệp hội các quốc gia Đông Nam Á (ASEAN)',
          back: '- **Thành lập:** **8/8/1967** tại Bangkok (Thái Lan) với 5 nước sáng lập.\n- **Việt Nam gia nhập:** **28/7/1995** (thành viên thứ 7), mở rộng thành ASEAN-10 năm 1999.\n- **Cột mốc mới:** **Cộng đồng ASEAN** chính thức thành lập **31/12/2015** dựa trên 3 trụ cột: Chính trị – An ninh, Kinh tế, Văn hóa – Xã hội.',
        },
        {
          front: 'Toàn cầu hóa: Cơ hội và Thách thức',
          back: '- **Bản chất:** Sự tăng trưởng mạnh mẽ của thương mại, đầu tư, công nghệ và liên kết quốc tế vượt biên giới quốc gia.\n- **Cơ hội:** Tiếp cận vốn, công nghệ, mở rộng thị trường, nâng cao hiệu quả kinh tế.\n- **Thách thức:** Cạnh tranh gay gắt, nguy cơ lệ thuộc, bất bình đẳng giàu nghèo, biến đổi khí hậu và giữ gìn bản sắc văn hóa dân tộc.',
        },
      ],
    },
  ];
