/**
 * Dữ liệu seed 6 đề Quiz luyện tập (PRACTICE) Lịch sử Việt Nam (72 câu).
 * Biên soạn theo SGK Lịch sử GDPT 2018 và chính sử Việt Nam.
 */

export interface EnrichmentQuizQuestionSpec {
  readonly type:
    | 'SINGLE_CHOICE'
    | 'TRUE_FALSE'
    | 'MULTIPLE_CHOICE'
    | 'ORDERING'
    | 'MATCHING'
    | 'FILL_IN_BLANK';
  readonly prompt: string;
  readonly explanation: string;
  readonly difficulty: 'EASY' | 'MEDIUM' | 'HARD';
  readonly options?: readonly {
    id: string;
    text: string;
    isCorrect: boolean;
  }[];
  readonly correctAnswer?: boolean;
  readonly items?: readonly { id: string; label: string }[];
  readonly correctOrder?: readonly string[];
  readonly leftItems?: readonly { id: string; label: string }[];
  readonly rightItems?: readonly { id: string; label: string }[];
  readonly correctPairs?: readonly { leftId: string; rightId: string }[];
  readonly acceptedAnswers?: readonly string[];
  readonly caseSensitive?: boolean;
}

export interface EnrichmentQuizSpec {
  readonly title: string;
  readonly description: string;
  readonly passingScorePercent: number;
  readonly timeLimitMinutes: number;
  readonly topicSlugs: readonly string[];
  readonly questions: readonly EnrichmentQuizQuestionSpec[];
}

export const VIETNAM_PRACTICE_QUIZZES: readonly EnrichmentQuizSpec[] = [
  // =========================================================================
  // ĐỀ 1: Văn Lang – Âu Lạc & Nghìn năm Chống Bắc thuộc (TK VII TCN – 938)
  // =========================================================================
  {
    title:
      'Luyện tập: Văn Lang – Âu Lạc & Nghìn năm Chống Bắc thuộc (TK VII TCN – 938)',
    description:
      'Củng cố kiến thức về nền văn minh sông Hồng, hai nhà nước đầu tiên Văn Lang – Âu Lạc và tiến trình hơn một nghìn năm đấu tranh bền bỉ giành độc lập, tự chủ cho tới chiến thắng Bạch Đằng năm 938.',
    passingScorePercent: 70,
    timeLimitMinutes: 15,
    topicSlugs: ['lich-su-viet-nam'],
    questions: [
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'EASY',
        prompt:
          'Nhà nước đầu tiên trong lịch sử Việt Nam là Văn Lang ra đời vào khoảng thời gian nào và đặt kinh đô ở đâu?',
        options: [
          {
            id: 'a',
            text: 'Khoảng thế kỉ VII TCN, kinh đô ở Phong Châu (Phú Thọ ngày nay).',
            isCorrect: true,
          },
          {
            id: 'b',
            text: 'Năm 208 TCN, kinh đô ở Cổ Loa (Đông Anh, Hà Nội ngày nay).',
            isCorrect: false,
          },
          {
            id: 'c',
            text: 'Năm 179 TCN, kinh đô ở Long Biên (Bắc Ninh ngày nay).',
            isCorrect: false,
          },
          {
            id: 'd',
            text: 'Khoảng thế kỉ X TCN, kinh đô ở Hoa Lư (Ninh Bình ngày nay).',
            isCorrect: false,
          },
        ],
        explanation:
          'Theo SGK Lịch sử và Địa lí 6 (GDPT 2018), khoảng thế kỉ VII TCN, thủ lĩnh bộ lạc Văn Lang thống nhất các bộ lạc vùng Bắc Bộ và Bắc Trung Bộ lập nên nước Văn Lang, xưng là Hùng Vương, đóng đô tại Phong Châu (Phú Thọ).',
      },
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'EASY',
        prompt:
          'Cuộc khởi nghĩa lớn nào mở đầu cho phong trào đấu tranh giành độc lập của nhân dân ta trong thời kì Bắc thuộc (năm 40)?',
        options: [
          { id: 'a', text: 'Khởi nghĩa Bà Triệu.', isCorrect: false },
          { id: 'b', text: 'Khởi nghĩa Hai Bà Trưng.', isCorrect: true },
          { id: 'c', text: 'Khởi nghĩa Lý Bí.', isCorrect: false },
          { id: 'd', text: 'Khởi nghĩa Mai Thúc Loan.', isCorrect: false },
        ],
        explanation:
          'Mùa xuân năm 40, Hai Bà Trưng (Trưng Trắc và Trưng Nhị) phất cờ khởi nghĩa tại Hát Môn (Hà Nội), đánh đổ chính quyền đô hộ nhà Hán và giành lại độc lập trong hơn 3 năm (40 – 43).',
      },
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'MEDIUM',
        prompt:
          'Ai là người lãnh đạo cuộc khởi nghĩa năm 542 chống nhà Lương và lập ra nhà nước Vạn Xuân năm 544?',
        options: [
          { id: 'a', text: 'Phùng Hưng.', isCorrect: false },
          { id: 'b', text: 'Triệu Quang Phục.', isCorrect: false },
          { id: 'c', text: 'Lý Bí (Lý Nam Đế).', isCorrect: true },
          { id: 'd', text: 'Khúc Thừa Dụ.', isCorrect: false },
        ],
        explanation:
          'Năm 542, Lý Bí khởi nghĩa đánh đuổi thứ sử Tiêu Tư của nhà Lương. Mùa xuân năm 544, ông lên ngôi Hoàng đế (Lý Nam Đế), đặt quốc hiệu là Vạn Xuân, đóng đô ở vùng cửa sông Tô Lịch (Hà Nội).',
      },
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'HARD',
        prompt:
          'Sự kiện năm 905 của Khúc Thừa Dụ có ý nghĩa lịch sử đặc biệt như thế nào trong tiến trình chống Bắc thuộc?',
        options: [
          {
            id: 'a',
            text: 'Chấm dứt hoàn toàn mọi cuộc xâm lược của phong kiến phương Bắc.',
            isCorrect: false,
          },
          {
            id: 'b',
            text: 'Mở đầu thời kì giành quyền tự chủ lâu dài, tạo tiền đề trực tiếp cho độc lập hoàn toàn năm 938.',
            isCorrect: true,
          },
          {
            id: 'c',
            text: 'Lập nên triều đại phong kiến đầu tiên xưng Hoàng đế sau thời kì Bắc thuộc.',
            isCorrect: false,
          },
          {
            id: 'd',
            text: 'Đánh bại đạo quân thủy của Hoằng Tháo trên sông Bạch Đằng.',
            isCorrect: false,
          },
        ],
        explanation:
          'Năm 905, nhân lúc nhà Đường suy yếu, Khúc Thừa Dụ tiến vào chiếm thành Tống Bình, tự xưng Tiết độ sứ, khôi phục quyền tự chủ trên thực tế sau hơn 1.000 năm bị đô hộ. Đây là bước ngoặt mở đường cho Dương Đình Nghệ (931) và Ngô Quyền (938).',
      },
      {
        type: 'TRUE_FALSE',
        difficulty: 'EASY',
        prompt:
          'Nước Âu Lạc do Thục Phán (An Dương Vương) lập nên sau cuộc kháng chiến chống quân Tần thắng lợi năm 208 TCN, có kinh đô là thành Cổ Loa.',
        correctAnswer: true,
        explanation:
          'Đúng. Năm 208 TCN, Thục Phán hợp nhất vùng đất của người Tây Âu và Lạc Việt lập nên nước Âu Lạc, tự xưng An Dương Vương và xây dựng kinh đô Cổ Loa (Đông Anh, Hà Nội) với hệ thống thành ốc xoáy độc đáo.',
      },
      {
        type: 'TRUE_FALSE',
        difficulty: 'MEDIUM',
        prompt:
          'Trận thủy chiến trên sông Bạch Đằng năm 938 do Ngô Quyền lãnh đạo đã đánh bại đạo quân xâm lược của nhà Tống.',
        correctAnswer: false,
        explanation:
          'Sai. Năm 938, Ngô Quyền dùng trận địa cọc ngầm đánh bại đạo quân thủy của nhà Nam Hán do thái tử Lưu Hoằng Tháo chỉ huy. Cuộc kháng chiến chống nhà Tống lần thứ nhất diễn ra sau đó vào năm 981 dưới sự lãnh đạo của Lê Hoàn.',
      },
      {
        type: 'MULTIPLE_CHOICE',
        difficulty: 'MEDIUM',
        prompt:
          'Những nguyên nhân nào giúp nhân dân ta không bị đồng hóa và vẫn bảo tồn được bản sắc văn hóa dân tộc trong suốt hơn một nghìn năm Bắc thuộc?',
        options: [
          {
            id: 'a',
            text: 'Bền bỉ gìn giữ tiếng nói, phong tục tập quán truyền thống trong phạm vi làng xã.',
            isCorrect: true,
          },
          {
            id: 'b',
            text: 'Chủ động tiếp thu có chọn lọc yếu tố văn hóa bên ngoài để làm giàu văn hóa bản địa.',
            isCorrect: true,
          },
          {
            id: 'c',
            text: 'Các triều đại phong kiến phương Bắc hoàn toàn không áp đặt chính sách đồng hóa.',
            isCorrect: false,
          },
          {
            id: 'd',
            text: 'Tinh thần yêu nước, ý thức tự cường và truyền thống đoàn kết đấu tranh không ngừng.',
            isCorrect: true,
          },
        ],
        explanation:
          'Dù chính quyền đô hộ thi hành nhiều chính sách đồng hóa hà khắc, nhân dân ta vẫn giữ vững ngôn ngữ, tín ngưỡng tổ tiên, sinh hoạt cộng đồng làng xã và tiếp thu có chọn lọc văn hóa Trung Hoa, Ấn Độ (Phật giáo) để làm giàu bản sắc dân tộc.',
      },
      {
        type: 'MULTIPLE_CHOICE',
        difficulty: 'HARD',
        prompt:
          'Trong giai đoạn từ năm 905 đến năm 938, những nhân vật nào đã trực tiếp góp phần xây dựng hoặc bảo vệ chính quyền tự chủ trước khi Ngô Quyền lên ngôi?',
        options: [
          { id: 'a', text: 'Khúc Thừa Dụ.', isCorrect: true },
          { id: 'b', text: 'Khúc Hạo.', isCorrect: true },
          { id: 'c', text: 'Dương Đình Nghệ.', isCorrect: true },
          { id: 'd', text: 'Kiều Công Tiễn.', isCorrect: false },
        ],
        explanation:
          'Khúc Thừa Dụ (905) mở đầu nền tự chủ; Khúc Hạo tiến hành cải cách hành chính – thuế khóa củng cố tự chủ; Dương Đình Nghệ (931) đánh đuổi quân Nam Hán khôi phục tự chủ. Ngược lại, Kiều Công Tiễn sát hại Dương Đình Nghệ và cầu viện Nam Hán (937).',
      },
      {
        type: 'ORDERING',
        difficulty: 'MEDIUM',
        prompt:
          'Sắp xếp các sự kiện lịch sử sau theo đúng thứ tự thời gian từ sớm nhất đến muộn nhất:',
        items: [
          { id: 'i3', label: 'Khởi nghĩa Lý Bí, lập nước Vạn Xuân' },
          { id: 'i1', label: 'Triệu Đà thôn tính nước Âu Lạc' },
          { id: 'i4', label: 'Chiến thắng Bạch Đằng của Ngô Quyền' },
          { id: 'i2', label: 'Khởi nghĩa Hai Bà Trưng bùng nổ' },
        ],
        correctOrder: ['i1', 'i2', 'i3', 'i4'],
        explanation:
          'Thứ tự đúng: Triệu Đà thôn tính Âu Lạc (179 TCN) → Khởi nghĩa Hai Bà Trưng (năm 40) → Khởi nghĩa Lý Bí, lập nước Vạn Xuân (542 – 544) → Chiến thắng Bạch Đằng của Ngô Quyền (938).',
      },
      {
        type: 'MATCHING',
        difficulty: 'MEDIUM',
        prompt:
          'Nối tên nhân vật lịch sử với cuộc khởi nghĩa hoặc sự kiện tiêu biểu tương ứng:',
        leftItems: [
          { id: 'l1', label: 'Triệu Thị Trinh (Bà Triệu)' },
          { id: 'l2', label: 'Mai Thúc Loan (Mai Hắc Đế)' },
          { id: 'l3', label: 'Phùng Hưng' },
          { id: 'l4', label: 'Dương Đình Nghệ' },
        ],
        rightItems: [
          { id: 'r3', label: 'Đánh chiếm thành Tống Bình cuối thế kỉ VIII' },
          { id: 'r1', label: 'Khởi nghĩa chống nhà Ngô năm 248 ở Cửu Chân' },
          {
            id: 'r4',
            label: 'Đánh đuổi quân Nam Hán năm 931, giành lại Đại La',
          },
          {
            id: 'r2',
            label: 'Khởi nghĩa chống nhà Đường đầu thế kỉ VIII tại Hoan Châu',
          },
        ],
        correctPairs: [
          { leftId: 'l1', rightId: 'r1' },
          { leftId: 'l2', rightId: 'r2' },
          { leftId: 'l3', rightId: 'r3' },
          { leftId: 'l4', rightId: 'r4' },
        ],
        explanation:
          'Bà Triệu khởi nghĩa năm 248 chống nhà Ngô; Mai Thúc Loan khởi nghĩa khoảng 713 – 722 tại Hoan Châu (Nghệ An) chống nhà Đường; Phùng Hưng chiếm Tống Bình cuối thế kỉ VIII; Dương Đình Nghệ đánh đuổi quân Nam Hán năm 931.',
      },
      {
        type: 'FILL_IN_BLANK',
        difficulty: 'EASY',
        prompt:
          'Năm 179 TCN, nước Âu Lạc bị _______ (vua nước Nam Việt) đánh chiếm, mở đầu thời kì hơn 1.000 năm Bắc thuộc.',
        acceptedAnswers: ['Triệu Đà', 'Trieu Da'],
        caseSensitive: false,
        explanation:
          'Năm 179 TCN, Triệu Đà dùng mưu kế chia rẽ nội bộ triều đình Âu Lạc rồi tiến quân đánh chiếm, sáp nhập Âu Lạc vào nước Nam Việt.',
      },
      {
        type: 'FILL_IN_BLANK',
        difficulty: 'HARD',
        prompt:
          'Trong trận thủy chiến Bạch Đằng năm 938, thái tử nhà Nam Hán trực tiếp chỉ huy đạo quân thủy bị tử trận tên là _______ (ghi tên thường gọi trong SGK).',
        acceptedAnswers: [
          'Hoằng Tháo',
          'Hoang Thao',
          'Lưu Hoằng Tháo',
          'Luu Hoang Thao',
        ],
        caseSensitive: false,
        explanation:
          'Vua Nam Hán Lưu Cung sai con trai là thái tử Lưu Hoằng Tháo đem thủy quân tiến vào cửa sông Bạch Đằng và bị trận địa cọc ngầm của Ngô Quyền tiêu diệt hoàn toàn năm 938.',
      },
    ],
  },

  // =========================================================================
  // ĐỀ 2: Ngô – Đinh – Tiền Lê – Lý: Xây dựng nhà nước Đại Việt (939 – 1225)
  // =========================================================================
  {
    title:
      'Luyện tập: Ngô – Đinh – Tiền Lê – Lý: Xây dựng nhà nước Đại Việt (939 – 1225)',
    description:
      'Khảo sát quá trình xác lập và củng cố nhà nước quân chủ độc lập từ nhà Ngô, Đinh, Tiền Lê đến triều Lý: dời đô về Thăng Long, định quốc hiệu Đại Việt, hoàn thiện luật pháp, khoa cử và kháng chiến chống Tống.',
    passingScorePercent: 70,
    timeLimitMinutes: 15,
    topicSlugs: ['lich-su-viet-nam'],
    questions: [
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'EASY',
        prompt:
          'Năm 968, sau khi dẹp loạn 12 sứ quân, Đinh Bộ Lĩnh lên ngôi Hoàng đế, đặt quốc hiệu là gì và đóng đô ở đâu?',
        options: [
          { id: 'a', text: 'Đại Việt – kinh đô Thăng Long.', isCorrect: false },
          { id: 'b', text: 'Đại Cồ Việt – kinh đô Hoa Lư.', isCorrect: true },
          { id: 'c', text: 'Vạn Xuân – kinh đô Cổ Loa.', isCorrect: false },
          { id: 'd', text: 'Đại Ngu – kinh đô Tây Đô.', isCorrect: false },
        ],
        explanation:
          'Năm 968, Đinh Bộ Lĩnh thống nhất đất nước, lên ngôi Đinh Tiên Hoàng, đặt quốc hiệu là Đại Cồ Việt (nước Việt lớn) và chọn Hoa Lư (Ninh Bình) làm kinh đô.',
      },
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'EASY',
        prompt:
          'Ai là người ban hành "Chiếu dời đô" (Thiên đô chiếu) năm 1010, chuyển kinh đô từ Hoa Lư về thành Đại La và đổi tên thành Thăng Long?',
        options: [
          { id: 'a', text: 'Lê Hoàn (Lê Đại Hành).', isCorrect: false },
          { id: 'b', text: 'Lý Công Uẩn (Lý Thái Tổ).', isCorrect: true },
          { id: 'c', text: 'Lý Thánh Tông.', isCorrect: false },
          { id: 'd', text: 'Lý Thường Kiệt.', isCorrect: false },
        ],
        explanation:
          'Mùa thu năm 1010, vua Lý Công Uẩn (Lý Thái Tổ) ban "Chiếu dời đô" chuyển kinh đô từ vùng núi hẹp Hoa Lư về vùng đồng bằng trung tâm Đại La và đổi tên là Thăng Long (Hà Nội ngày nay).',
      },
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'MEDIUM',
        prompt:
          'Vị vua nào của nhà Lý đã chính thức đổi quốc hiệu nước ta từ Đại Cồ Việt thành Đại Việt vào năm 1054?',
        options: [
          { id: 'a', text: 'Lý Thái Tổ.', isCorrect: false },
          { id: 'b', text: 'Lý Thái Tông.', isCorrect: false },
          { id: 'c', text: 'Lý Thánh Tông.', isCorrect: true },
          { id: 'd', text: 'Lý Nhân Tông.', isCorrect: false },
        ],
        explanation:
          'Theo Đại Việt sử ký toàn thư, tháng 10 năm Giáp Ngọ (1054), vua Lý Thánh Tông (Lý Nhật Tôn) lên ngôi nối nghiệp cha và chính thức đổi quốc hiệu từ Đại Cồ Việt thành Đại Việt.',
      },
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'HARD',
        prompt:
          'Điểm độc đáo trong chủ trương quân sự "Tiên phát chế nhân" của Lý Thường Kiệt trong cuộc kháng chiến chống Tống (1075 – 1077) là gì?',
        options: [
          {
            id: 'a',
            text: 'Chủ động tấn công trước vào các căn cứ hậu cần của địch ở sát biên giới để chặn mũi nhọn xâm lược.',
            isCorrect: true,
          },
          {
            id: 'b',
            text: 'Rút toàn bộ quân dân khỏi Thăng Long thực hiện "vườn không nhà trống".',
            isCorrect: false,
          },
          {
            id: 'c',
            text: 'Dùng trận địa cọc ngầm trên cửa sông Bạch Đằng tiêu diệt thủy binh địch.',
            isCorrect: false,
          },
          {
            id: 'd',
            text: 'Kêu gọi quân đội Chăm-pa cùng tham gia tiến công kinh đô Biện Kinh.',
            isCorrect: false,
          },
        ],
        explanation:
          'Tháng 10/1075, Lý Thường Kiệt cùng Tông Đản đưa hơn 10 vạn quân đánh phá ba châu Khâm, Liêm, Ung (căn cứ hậu cần xâm lược của nhà Tống), phá hủy kho lương rồi rút về dựng phòng tuyến sông Như Nguyệt (1076 – 1077).',
      },
      {
        type: 'TRUE_FALSE',
        difficulty: 'EASY',
        prompt:
          'Năm 1042, dưới thời vua Lý Thái Tông, triều đình đã ban hành bộ luật Hình thư – bộ luật thành văn đầu tiên của nước ta.',
        correctAnswer: true,
        explanation:
          'Đúng. Bộ luật Hình thư (1042) được ban hành thời vua Lý Thái Tông, là bộ luật thành văn đầu tiên trong lịch sử phong kiến Việt Nam, giúp việc cai trị bằng pháp luật trở nên minh bạch và thống nhất hơn.',
      },
      {
        type: 'TRUE_FALSE',
        difficulty: 'MEDIUM',
        prompt:
          'Khoa thi Nho học đầu tiên ở nước ta (năm 1075) và trường Quốc Tử Giám (năm 1076) được thành lập dưới thời vua Lý Thái Tổ.',
        correctAnswer: false,
        explanation:
          'Sai. Văn Miếu được lập năm 1070 thời vua Lý Thánh Tông; còn khoa thi Nho học đầu tiên (1075) và trường Quốc Tử Giám (1076) được mở dưới thời vua Lý Nhân Tông.',
      },
      {
        type: 'MULTIPLE_CHOICE',
        difficulty: 'MEDIUM',
        prompt:
          'Những kết quả và ý nghĩa nào gắn liền với chiến thắng của quân dân Đại Việt trên phòng tuyến sông Như Nguyệt (1077)?',
        options: [
          {
            id: 'a',
            text: 'Đập tan âm mưu xâm lược của nhà Tống, bảo vệ vững chắc nền độc lập của Đại Việt.',
            isCorrect: true,
          },
          {
            id: 'b',
            text: 'Bài thơ "Nam quốc sơn hà" khẳng định đanh thép chủ quyền thiêng liêng của dân tộc.',
            isCorrect: true,
          },
          {
            id: 'c',
            text: 'Nhà Lý chủ động "giảng hòa" mở đường cho quân Tống rút về để giữ bang giao hòa hiếu.',
            isCorrect: true,
          },
          {
            id: 'd',
            text: 'Quân Đại Việt tiếp tục truy kích chiếm đóng toàn bộ vùng Lưỡng Quảng.',
            isCorrect: false,
          },
        ],
        explanation:
          'Mùa xuân năm 1077, sau đòn phản công vượt sông Như Nguyệt khiến quân Tống đại bại, Lý Thường Kiệt chủ động đề nghị giảng hòa để kết thúc chiến tranh, bảo toàn lực lượng và giữ quan hệ hòa hiếu với nhà Tống.',
      },
      {
        type: 'MULTIPLE_CHOICE',
        difficulty: 'HARD',
        prompt:
          'Vì sao cuộc dời đô của Lý Công Uẩn từ Hoa Lư về Thăng Long (1010) được xem là bước ngoặt mở ra kỉ nguyên phát triển rực rỡ của văn minh Đại Việt?',
        options: [
          {
            id: 'a',
            text: 'Thăng Long nằm ở trung tâm đồng bằng Bắc Bộ, giao thông thủy – bộ thuận lợi.',
            isCorrect: true,
          },
          {
            id: 'b',
            text: 'Thể hiện tầm nhìn chiến lược chuyển từ thế phòng thủ sang thế phát triển toàn diện đất nước.',
            isCorrect: true,
          },
          {
            id: 'c',
            text: 'Tạo điều kiện mở rộng kinh tế, đô thị, giáo dục và văn hóa lâu dài cho Đại Việt.',
            isCorrect: true,
          },
          {
            id: 'd',
            text: 'Tránh được hoàn toàn mọi mối đe dọa xâm lược từ phương Bắc.',
            isCorrect: false,
          },
        ],
        explanation:
          'Hoa Lư có địa thế núi đá hiểm trở phù hợp phòng thủ buổi đầu tự chủ, nhưng chật hẹp. Thăng Long là vùng đất "rộng mà bằng, đất đai cao ráo thoáng mát", thuận lợi phát triển kinh tế, chính trị, văn hóa và củng cố khối thống nhất quốc gia.',
      },
      {
        type: 'ORDERING',
        difficulty: 'MEDIUM',
        prompt:
          'Sắp xếp các sự kiện dưới thời Ngô – Đinh – Tiền Lê – Lý theo đúng trình tự thời gian:',
        items: [
          {
            id: 'i2',
            label: 'Lê Hoàn lãnh đạo kháng chiến chống Tống thắng lợi',
          },
          { id: 'i4', label: 'Vua Lý Thánh Tông đổi quốc hiệu thành Đại Việt' },
          { id: 'i1', label: 'Đinh Bộ Lĩnh lập nước Đại Cồ Việt' },
          { id: 'i3', label: 'Lý Công Uẩn ban Chiếu dời đô về Thăng Long' },
        ],
        correctOrder: ['i1', 'i2', 'i3', 'i4'],
        explanation:
          'Trình tự đúng: Lập nước Đại Cồ Việt (968) → Lê Hoàn kháng chiến chống Tống (981) → Chiếu dời đô về Thăng Long (1010) → Đổi quốc hiệu thành Đại Việt (1054).',
      },
      {
        type: 'MATCHING',
        difficulty: 'MEDIUM',
        prompt:
          'Nối các mốc thời gian thời Lý với thành tựu lập pháp, văn hóa, giáo dục tương ứng:',
        leftItems: [
          { id: 'l1', label: 'Năm 1042' },
          { id: 'l2', label: 'Năm 1070' },
          { id: 'l3', label: 'Năm 1075' },
          { id: 'l4', label: 'Năm 1076' },
        ],
        rightItems: [
          {
            id: 'r4',
            label: 'Thành lập Quốc Tử Giám – trường đại học đầu tiên',
          },
          { id: 'r1', label: 'Ban hành bộ luật Hình thư' },
          { id: 'r3', label: 'Tổ chức khoa thi Nho học đầu tiên' },
          { id: 'r2', label: 'Xây dựng Văn Miếu ở kinh thành Thăng Long' },
        ],
        correctPairs: [
          { leftId: 'l1', rightId: 'r1' },
          { leftId: 'l2', rightId: 'r2' },
          { leftId: 'l3', rightId: 'r3' },
          { leftId: 'l4', rightId: 'r4' },
        ],
        explanation:
          'Dưới triều Lý: 1042 ban hành Hình thư; 1070 dựng Văn Miếu; 1075 mở khoa thi Minh kinh bác học (khoa thi Nho học đầu tiên); 1076 lập Quốc Tử Giám.',
      },
      {
        type: 'FILL_IN_BLANK',
        difficulty: 'EASY',
        prompt:
          'Năm 939, sau khi lên ngôi vua và mở ra triều Ngô, Ngô Quyền chọn _______ làm kinh đô.',
        acceptedAnswers: ['Cổ Loa', 'Co Loa'],
        caseSensitive: false,
        explanation:
          'Mùa xuân năm 939, Ngô Quyền xưng vương (bỏ chức Tiết độ sứ của phương Bắc) và chọn Cổ Loa (từng là kinh đô nước Âu Lạc) làm kinh đô nhằm thể hiện sự kế nối truyền thống độc lập của tổ tiên.',
      },
      {
        type: 'FILL_IN_BLANK',
        difficulty: 'HARD',
        prompt:
          'Bức phòng tuyến kiên cố do Lý Thường Kiệt xây dựng vào cuối năm 1076 để chặn đạo quân Tống của Quách Quỳ nằm bên bờ nam sông _______ (nay là sông Cầu).',
        acceptedAnswers: [
          'Như Nguyệt',
          'Nhu Nguyet',
          'sông Như Nguyệt',
          'song Nhu Nguyet',
        ],
        caseSensitive: false,
        explanation:
          'Phòng tuyến sông Như Nguyệt (khúc sông Cầu qua Bắc Ninh ngày nay) là chiến tuyến phòng ngự kết hợp phản công tiêu biểu trong cuộc kháng chiến chống Tống năm 1076 – 1077.',
      },
    ],
  },

  // =========================================================================
  // ĐỀ 3: Vương triều Trần & Ba lần kháng chiến chống Nguyên – Mông (1225 – 1400)
  // =========================================================================
  {
    title:
      'Luyện tập: Vương triều Trần & Ba lần kháng chiến chống Nguyên – Mông (1225 – 1400)',
    description:
      'Tìm hiểu thể chế triều Trần, thành tựu văn hóa – sử học – giáo dục Đại Việt thế kỉ XIII – XIV và hào khí Đông A trong ba lần đánh tan đế chế Mông – Nguyên xâm lược.',
    passingScorePercent: 70,
    timeLimitMinutes: 15,
    topicSlugs: ['lich-su-viet-nam'],
    questions: [
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'EASY',
        prompt:
          'Trong cuộc kháng chiến lần thứ nhất chống quân Mông Cổ (năm 1258), trận phản công quyết định đánh đuổi giặc ra khỏi Thăng Long diễn ra tại đâu?',
        options: [
          { id: 'a', text: 'Đông Bộ Đầu.', isCorrect: true },
          { id: 'b', text: 'Chương Dương.', isCorrect: false },
          { id: 'c', text: 'Vân Đồn.', isCorrect: false },
          { id: 'd', text: 'Hàm Tử.', isCorrect: false },
        ],
        explanation:
          'Sau khi thực hiện kế sách "vườn không nhà trống" khiến quân Mông Cổ (Ngột Lương Hợp Thai) thiếu lương suy yếu, nhà Trần phản công lớn và giành thắng lợi quyết định tại Đông Bộ Đầu (1258), kết thúc kháng chiến chỉ sau chưa đầy một tháng.',
      },
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'EASY',
        prompt:
          'Vị tướng nào được vua Trần cử làm Quốc công tiết chế, tổng chỉ huy quân đội trong kháng chiến chống quân Nguyên lần thứ hai và thứ ba?',
        options: [
          { id: 'a', text: 'Trần Thủ Độ.', isCorrect: false },
          {
            id: 'b',
            text: 'Trần Quốc Tuấn (Hưng Đạo Đại vương).',
            isCorrect: true,
          },
          { id: 'c', text: 'Trần Quang Khải.', isCorrect: false },
          { id: 'd', text: 'Trần Khánh Dư.', isCorrect: false },
        ],
        explanation:
          'Trần Quốc Tuấn (Hưng Đạo Đại vương) được giao trọng trách Quốc công tiết chế, trực tiếp lãnh đạo quân dân Đại Việt và soạn "Hịch tướng sĩ", "Binh thư yếu lược" góp phần quyết định vào thắng lợi năm 1285 và 1288.',
      },
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'MEDIUM',
        prompt:
          'Bộ quốc sử đầu tiên của Việt Nam do Lê Văn Hưu biên soạn và dâng lên vua Trần Thánh Tông năm 1272 có tên là gì?',
        options: [
          { id: 'a', text: 'Đại Việt sử ký toàn thư.', isCorrect: false },
          { id: 'b', text: 'Đại Việt sử ký.', isCorrect: true },
          { id: 'c', text: 'Việt sử lược.', isCorrect: false },
          { id: 'd', text: 'Lam Sơn thực lục.', isCorrect: false },
        ],
        explanation:
          'Năm 1272, nhà sử học Lê Văn Hưu hoàn thành bộ "Đại Việt sử ký" gồm 30 quyển, ghi chép lịch sử từ Triệu Đà đến Lý Chiêu Hoàng. Đây là bộ quốc sử chính thức đầu tiên của nước ta.',
      },
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'HARD',
        prompt:
          'Trong cuộc kháng chiến chống quân Nguyên lần thứ ba (1287 – 1288), trận đánh nào của Trần Khánh Dư đã phá hủy hoàn toàn đoàn thuyền lương của Trương Văn Hổ, tạo bước ngoặt đẩy quân Nguyên vào thế khốn quẫn?',
        options: [
          { id: 'a', text: 'Trận Tây Kết.', isCorrect: false },
          { id: 'b', text: 'Trận Bình Lệ Nguyên.', isCorrect: false },
          { id: 'c', text: 'Trận Vân Đồn (Cửa Lục).', isCorrect: true },
          { id: 'd', text: 'Trận Nội Bàng.', isCorrect: false },
        ],
        explanation:
          'Tháng 2/1288, tướng Trần Khánh Dư mai phục tại Vân Đồn (Quảng Ninh), tiêu diệt và đánh đắm đoàn thuyền lương của Trương Văn Hổ, khiến đại quân Thoát Hoan thiếu lương nghiêm trọng và buộc phải rút lui qua sông Bạch Đằng.',
      },
      {
        type: 'TRUE_FALSE',
        difficulty: 'EASY',
        prompt:
          'Hội nghị Diên Hồng do Thượng hoàng Trần Thánh Tông triệu tập (cuối năm 1284 – đầu năm 1285) quy tụ các bậc phụ lão trong cả nước để bàn kế sách chống quân Nguyên.',
        correctAnswer: true,
        explanation:
          'Đúng. Tháng Chạp năm Giáp Thân (cuối 1284 – đầu 1285 dương lịch), Thượng hoàng Trần Thánh Tông triệu tập các bô lão về điện Diên Hồng. Toàn thể bô lão đều đồng thanh hô "Đánh!", biểu thị quyết tâm đoàn kết toàn dân.',
      },
      {
        type: 'TRUE_FALSE',
        difficulty: 'MEDIUM',
        prompt:
          'Vua Trần Nhân Tông sau khi lãnh đạo đất nước đánh thắng giặc Nguyên đã xuất gia ở Yên Tử và sáng lập Thiền phái Trúc Lâm.',
        correctAnswer: true,
        explanation:
          'Đúng. Sau khi nhường ngôi làm Thái thượng hoàng, Trần Nhân Tông lên núi Yên Tử (Quảng Ninh) tu hành và sáng lập Thiền phái Trúc Lâm Yên Tử – dòng thiền mang đậm bản sắc Phật giáo Đại Việt nhập thế.',
      },
      {
        type: 'MULTIPLE_CHOICE',
        difficulty: 'MEDIUM',
        prompt:
          'Những yếu tố nào tạo nên thắng lợi vĩ đại của quân dân Đại Việt trong ba lần kháng chiến chống quân Mông – Nguyên (1258, 1285, 1287 – 1288)?',
        options: [
          {
            id: 'a',
            text: 'Tinh thần đoàn kết toàn dân, vua tôi đồng lòng với "Hào khí Đông A".',
            isCorrect: true,
          },
          {
            id: 'b',
            text: 'Chiến lược linh hoạt: chủ động rút lui, thực hiện "vườn không nhà trống", tránh chỗ mạnh đánh chỗ yếu.',
            isCorrect: true,
          },
          {
            id: 'c',
            text: 'Sự lãnh đạo tài tình của vương triều Trần và danh tướng Trần Quốc Tuấn.',
            isCorrect: true,
          },
          {
            id: 'd',
            text: 'Đại Việt sở hữu lực lượng kỵ binh đông gấp nhiều lần đế chế Mông – Nguyên.',
            isCorrect: false,
          },
        ],
        explanation:
          'Đế chế Mông – Nguyên mạnh về kỵ binh và quy mô vượt trội, nhưng quân dân nhà Trần đã thắng lợi nhờ chiến tranh nhân dân, khối đại đoàn kết (Hội nghị Bình Than, Diên Hồng) và nghệ thuật quân sự độc đáo.',
      },
      {
        type: 'MULTIPLE_CHOICE',
        difficulty: 'HARD',
        prompt:
          'Các biện pháp tổ chức bộ máy nhà nước và pháp luật tiêu biểu nào được nhà Trần thực hiện để củng cố vương triều?',
        options: [
          {
            id: 'a',
            text: 'Thực hiện chế độ Thái thượng hoàng (vua nhường ngôi sớm cho con nhưng cùng trông coi việc nước).',
            isCorrect: true,
          },
          {
            id: 'b',
            text: 'Ban hành bộ "Quốc triều thông chế" (1230) để quy định nghi lễ, thể chế và pháp luật.',
            isCorrect: true,
          },
          {
            id: 'c',
            text: 'Mở khoa thi Tam khôi năm 1247 với Trạng nguyên trẻ tuổi Nguyễn Hiền (13 tuổi).',
            isCorrect: true,
          },
          {
            id: 'd',
            text: 'Chia cả nước thành 13 đạo thừa tuyên đứng đầu là ba ty Đô, Thừa, Hiến.',
            isCorrect: false,
          },
        ],
        explanation:
          'Chế độ Thái thượng hoàng, Quốc triều thông chế (1230) và khoa thi Tam khôi (1247: Nguyễn Hiền, Lê Văn Hưu, Đặng Ma La) thuộc triều Trần. Việc chia 13 đạo thừa tuyên (1471) là cải cách của vua Lê Thánh Tông thời Lê Sơ.',
      },
      {
        type: 'ORDERING',
        difficulty: 'MEDIUM',
        prompt:
          'Sắp xếp các sự kiện lịch sử thời Trần theo đúng trình tự thời gian:',
        items: [
          {
            id: 'i4',
            label: 'Chiến thắng thủy chiến Bạch Đằng đánh tan Ô Mã Nhi',
          },
          { id: 'i2', label: 'Lê Văn Hưu hoàn thành bộ Đại Việt sử ký' },
          { id: 'i1', label: 'Chiến thắng Đông Bộ Đầu (kháng chiến lần 1)' },
          {
            id: 'i3',
            label: 'Các chiến thắng Hàm Tử, Chương Dương (kháng chiến lần 2)',
          },
        ],
        correctOrder: ['i1', 'i2', 'i3', 'i4'],
        explanation:
          'Trình tự đúng: Đông Bộ Đầu (1258) → Đại Việt sử ký của Lê Văn Hưu (1272) → Hàm Tử, Chương Dương (1285) → Bạch Đằng lần thứ ba (9/4/1288).',
      },
      {
        type: 'MATCHING',
        difficulty: 'MEDIUM',
        prompt:
          'Nối tên danh nhân thời Trần với câu nói hoặc đóng góp lịch sử nổi tiếng:',
        leftItems: [
          { id: 'l1', label: 'Trần Thủ Độ' },
          { id: 'l2', label: 'Trần Bình Trọng' },
          { id: 'l3', label: 'Trần Quốc Tuấn' },
          { id: 'l4', label: 'Chu Văn An' },
        ],
        rightItems: [
          {
            id: 'r2',
            label:
              'Câu nói "Ta thà làm quỷ nước Nam, chứ không thèm làm vương đất Bắc"',
          },
          {
            id: 'r4',
            label: 'Người thầy mẫu mực, dâng "Thất trảm sớ" thời cuối Trần',
          },
          {
            id: 'r1',
            label: 'Câu nói "Đầu thần chưa rơi xuống đất, xin bệ hạ đừng lo"',
          },
          {
            id: 'r3',
            label:
              'Tác giả "Hịch tướng sĩ", tổng chỉ huy kháng chiến năm 1285 và 1288',
          },
        ],
        correctPairs: [
          { leftId: 'l1', rightId: 'r1' },
          { leftId: 'l2', rightId: 'r2' },
          { leftId: 'l3', rightId: 'r3' },
          { leftId: 'l4', rightId: 'r4' },
        ],
        explanation:
          'Trần Thủ Độ khẳng định quyết tâm năm 1258; Trần Bình Trọng hi sinh khí tiết năm 1285; Trần Quốc Tuấn soạn Hịch tướng sĩ; Chu Văn An là bậc danh nho giữ tiết tháo, dâng Thất trảm sớ đời vua Trần Dụ Tông.',
      },
      {
        type: 'FILL_IN_BLANK',
        difficulty: 'EASY',
        prompt:
          'Trận thủy chiến quyết định kết thúc thắng lợi cuộc kháng chiến chống quân Nguyên lần thứ ba diễn ra trên sông Bạch Đằng vào ngày 9 tháng 4 năm _______.',
        acceptedAnswers: ['1288', 'năm 1288', 'nam 1288'],
        caseSensitive: false,
        explanation:
          'Ngày 9 tháng 4 năm 1288 (mùng 8 tháng 3 âm lịch năm Mậu Tý), quân dân nhà Trần đánh tan đoàn chiến thuyền của Ô Mã Nhi và Phàn Tiếp trên sông Bạch Đằng.',
      },
      {
        type: 'FILL_IN_BLANK',
        difficulty: 'HARD',
        prompt:
          'Cuối năm 1282, vua Trần triệu tập hội nghị các vương hầu, tướng lĩnh tại bến _______ để bàn kế sách kháng chiến chống quân Nguyên xâm lược.',
        acceptedAnswers: [
          'Bình Than',
          'Binh Than',
          'bến Bình Than',
          'ben Binh Than',
        ],
        caseSensitive: false,
        explanation:
          'Tháng 10 năm Nhâm Ngọ (1282), triều đình nhà Trần mở Hội nghị Bình Than (Bắc Ninh ngày nay) để thống nhất chủ trương đánh giặc và phân công các tướng trấn giữ những vị trí trọng yếu.',
      },
    ],
  },

  // =========================================================================
  // ĐỀ 4: Khởi nghĩa Lam Sơn, Lê Sơ, Tây Sơn & Triều Nguyễn (1418 – 1884)
  // =========================================================================
  {
    title:
      'Luyện tập: Khởi nghĩa Lam Sơn, Lê Sơ, Tây Sơn & Triều Nguyễn (1418 – 1884)',
    description:
      'Tổng hợp các mốc lịch sử trọng yếu từ cuộc khởi nghĩa Lam Sơn, cải cách cực thịnh thời Lê Thánh Tông, phong trào Tây Sơn đánh tan quân Xiêm – Thanh cho tới giai đoạn triều Nguyễn đối mặt thực dân Pháp (1858 – 1884).',
    passingScorePercent: 70,
    timeLimitMinutes: 15,
    topicSlugs: ['lich-su-viet-nam'],
    questions: [
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'EASY',
        prompt:
          'Mùa xuân năm 1418, Lê Lợi dựng cờ khởi nghĩa chống ách đô hộ nhà Minh tại vùng đất nào?',
        options: [
          { id: 'a', text: 'Lam Sơn (Thanh Hóa).', isCorrect: true },
          { id: 'b', text: 'Tây Sơn (Bình Định).', isCorrect: false },
          { id: 'c', text: 'Hoa Lư (Ninh Bình).', isCorrect: false },
          { id: 'd', text: 'Đường Lâm (Hà Nội).', isCorrect: false },
        ],
        explanation:
          'Năm 1418, Lê Lợi dựng cờ khởi nghĩa ở vùng núi Lam Sơn (Thanh Hóa), tự xưng Bình Định vương, mở đầu cuộc đấu tranh 10 năm (1418 – 1427) lật đổ ách thống trị của nhà Minh.',
      },
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'EASY',
        prompt:
          'Bộ luật hoàn chỉnh và tiến bộ bậc nhất thời trung đại Việt Nam được ban hành dưới thời vua Lê Thánh Tông (năm 1483) là gì?',
        options: [
          { id: 'a', text: 'Hình thư.', isCorrect: false },
          {
            id: 'b',
            text: 'Quốc triều hình luật (Luật Hồng Đức).',
            isCorrect: true,
          },
          { id: 'c', text: 'Quốc triều thông chế.', isCorrect: false },
          {
            id: 'd',
            text: 'Hoàng Việt luật lệ (Luật Gia Long).',
            isCorrect: false,
          },
        ],
        explanation:
          'Năm 1483, vua Lê Thánh Tông ban hành Quốc triều hình luật (còn gọi là Luật Hồng Đức, 722 điều), nổi bật nhờ tính dân tộc, tính nhân đạo và có nhiều điều khoản bảo vệ quyền lợi phụ nữ.',
      },
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'MEDIUM',
        prompt:
          'Đầu năm 1789, vua Quang Trung (Nguyễn Huệ) đã lãnh đạo đại quân Tây Sơn đánh tan 20 vạn quân Thanh xâm lược bằng chiến thắng lừng lẫy nào?',
        options: [
          { id: 'a', text: 'Chi Lăng – Xương Giang.', isCorrect: false },
          { id: 'b', text: 'Rạch Gầm – Xoài Mút.', isCorrect: false },
          { id: 'c', text: 'Ngọc Hồi – Đống Đa.', isCorrect: true },
          { id: 'd', text: 'Tốt Động – Chúc Động.', isCorrect: false },
        ],
        explanation:
          'Từ đêm 30 Tết đến mùng 5 Tết năm Kỷ Dậu (1789), quân Tây Sơn dưới sự chỉ huy của Quang Trung tiến công thần tốc, đánh tan 29 vạn quân Thanh (trên 20 vạn chiến binh) tại Ngọc Hồi – Đống Đa, giải phóng Thăng Long.',
      },
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'HARD',
        prompt:
          'Bản hiệp ước nào được kí ngày 6 tháng 6 năm 1884 giữa triều đình nhà Nguyễn và thực dân Pháp đã đánh dấu việc Việt Nam hoàn toàn rơi vào ách đô hộ, bảo hộ của Pháp?',
        options: [
          { id: 'a', text: 'Hiệp ước Nhâm Tuất (1862).', isCorrect: false },
          { id: 'b', text: 'Hiệp ước Giáp Tuất (1874).', isCorrect: false },
          { id: 'c', text: 'Hiệp ước Harmand (1883).', isCorrect: false },
          { id: 'd', text: 'Hiệp ước Patenôtre (1884).', isCorrect: true },
        ],
        explanation:
          'Hiệp ước Patenôtre (Hòa ước Giáp Thân, kí ngày 6/6/1884) xác lập lại chế độ thuộc địa ở Nam Kỳ và bảo hộ ở Bắc Kỳ – Trung Kỳ, chấm dứt sự tồn tại của một nhà nước phong kiến Việt Nam độc lập có chủ quyền.',
      },
      {
        type: 'TRUE_FALSE',
        difficulty: 'EASY',
        prompt:
          'Tháng 1 năm 1785, Nguyễn Huệ đã lãnh đạo quân Tây Sơn đánh tan 5 vạn quân Xiêm xâm lược trên đoạn sông Tiền từ Rạch Gầm đến Xoài Mút.',
        correctAnswer: true,
        explanation:
          'Đúng. Đêm 19 rạng sáng 20/1/1785 (tháng Chạp năm Giáp Thìn), Nguyễn Huệ đặt trận địa mai phục thủy – bộ trên khúc sông Tiền đoạn Rạch Gầm – Xoài Mút (Tiền Giang), tiêu diệt gần như toàn bộ quân Xiêm xâm lược.',
      },
      {
        type: 'TRUE_FALSE',
        difficulty: 'MEDIUM',
        prompt:
          'Vua Gia Long đổi quốc hiệu nước ta thành Đại Nam vào năm 1804, còn vua Minh Mạng đổi thành Việt Nam vào năm 1839.',
        correctAnswer: false,
        explanation:
          'Sai (bị đảo ngược). Năm 1804, vua Gia Long chính thức đặt quốc hiệu là Việt Nam; còn vua Minh Mạng đổi quốc hiệu thành Đại Nam (ban dụ năm 1838, chính thức thi hành từ năm 1839).',
      },
      {
        type: 'MULTIPLE_CHOICE',
        difficulty: 'MEDIUM',
        prompt:
          'Trong cuộc cải cách hành chính toàn diện dưới thời vua Lê Thánh Tông (1466 – 1471), những thay đổi cốt lõi nào đã được thực hiện?',
        options: [
          {
            id: 'a',
            text: 'Bãi bỏ các chức Tể tướng, Đại hành khiển; nhà vua trực tiếp điều hành Lục bộ.',
            isCorrect: true,
          },
          {
            id: 'b',
            text: 'Đến năm 1471, định hình cả nước gồm 13 đạo thừa tuyên và phủ Trung Đô.',
            isCorrect: true,
          },
          {
            id: 'c',
            text: 'Đặt ba ty (Đô ty, Thừa ty, Hiến ty) tại mỗi đạo thừa tuyên để kiểm soát quyền lực chéo.',
            isCorrect: true,
          },
          {
            id: 'd',
            text: 'Cho phép các công thần quý tộc tự nắm quyền quân sự và thu thuế trọn đời ở địa phương.',
            isCorrect: false,
          },
        ],
        explanation:
          'Cải cách của vua Lê Thánh Tông nhằm tập trung quyền lực tuyệt đối vào tay Hoàng đế, bãi bỏ chức trung gian có quyền quá lớn, đặt Lục bộ – Lục khoa ở trung ương và 13 đạo thừa tuyên với 3 ty kiểm soát chéo ở địa phương.',
      },
      {
        type: 'MULTIPLE_CHOICE',
        difficulty: 'HARD',
        prompt:
          'Những chiến công và sự kiện quyết định nào trong năm 1426 – 1427 đã buộc nhà Minh phải chấp nhận thất bại, rút quân khỏi Đại Việt?',
        options: [
          {
            id: 'a',
            text: 'Trận Tốt Động – Chúc Động (tháng 11/1426).',
            isCorrect: true,
          },
          {
            id: 'b',
            text: 'Chiến thắng Chi Lăng – Xương Giang tiêu diệt viện binh Liễu Thăng (tháng 10/1427).',
            isCorrect: true,
          },
          { id: 'c', text: 'Hội thề Đông Quan (10/12/1427).', isCorrect: true },
          { id: 'd', text: 'Hiệp ước Nhâm Tuất (5/6/1862).', isCorrect: false },
        ],
        explanation:
          'Chiến thắng Tốt Động – Chúc Động (11/1426) đẩy Vương Thông vào thế cố thủ; chiến thắng Chi Lăng – Xương Giang (10/1427) đập tan 15 vạn viện binh; buộc nhà Minh phải dự Hội thề Đông Quan (10/12/1427) và rút toàn bộ quân về nước.',
      },
      {
        type: 'ORDERING',
        difficulty: 'MEDIUM',
        prompt:
          'Sắp xếp các sự kiện từ thế kỉ XV đến thế kỉ XIX theo đúng thứ tự thời gian:',
        items: [
          { id: 'i3', label: 'Vua Gia Long lên ngôi, lập ra triều Nguyễn' },
          {
            id: 'i1',
            label: 'Hoàn thành bộ bản đồ Hồng Đức (Hồng Đức bản đồ sách)',
          },
          { id: 'i4', label: 'Liên quân Pháp – Tây Ban Nha tấn công Đà Nẵng' },
          {
            id: 'i2',
            label: 'Chiến thắng Ngọc Hồi – Đống Đa đánh tan quân Thanh',
          },
        ],
        correctOrder: ['i1', 'i2', 'i3', 'i4'],
        explanation:
          'Thứ tự đúng: Bản đồ Hồng Đức hoàn thành (1490) → Ngọc Hồi – Đống Đa (1789) → Gia Long lập triều Nguyễn (1802) → Pháp – Tây Ban Nha nổ súng xâm lược Đà Nẵng (1858).',
      },
      {
        type: 'MATCHING',
        difficulty: 'MEDIUM',
        prompt:
          'Nối 4 hiệp ước bất bình đẳng của triều Nguyễn với nội dung chính:',
        leftItems: [
          { id: 'l1', label: 'Hiệp ước Nhâm Tuất (1862)' },
          { id: 'l2', label: 'Hiệp ước Giáp Tuất (1874)' },
          { id: 'l3', label: 'Hiệp ước Harmand (1883)' },
          { id: 'l4', label: 'Hiệp ước Patenôtre (1884)' },
        ],
        rightItems: [
          {
            id: 'r3',
            label:
              'Thừa nhận quyền bảo hộ của Pháp, cắt Thanh – Nghệ – Tĩnh ra khỏi Trung Kỳ',
          },
          {
            id: 'r1',
            label: 'Nhượng cho Pháp 3 tỉnh miền Đông Nam Kỳ và đảo Côn Lôn',
          },
          {
            id: 'r4',
            label:
              'Chính thức xác lập ách bảo hộ lâu dài trên toàn cõi, trả Thanh – Nghệ – Tĩnh về Trung Kỳ',
          },
          {
            id: 'r2',
            label: 'Công nhận chủ quyền của Pháp trên toàn bộ 6 tỉnh Nam Kỳ',
          },
        ],
        correctPairs: [
          { leftId: 'l1', rightId: 'r1' },
          { leftId: 'l2', rightId: 'r2' },
          { leftId: 'l3', rightId: 'r3' },
          { leftId: 'l4', rightId: 'r4' },
        ],
        explanation:
          'Quá trình mất nước qua 4 hiệp ước: 1862 mất 3 tỉnh miền Đông Nam Kỳ; 1874 mất cả 6 tỉnh Nam Kỳ; 1883 thừa nhận bảo hộ tạm thời và tách Thanh – Nghệ – Tĩnh; 1884 chốt ách đô hộ/bảo hộ toàn Việt Nam.',
      },
      {
        type: 'FILL_IN_BLANK',
        difficulty: 'EASY',
        prompt:
          'Mùa xuân năm 1771, ba anh em Nguyễn Nhạc, Nguyễn Huệ, Nguyễn Lữ dựng cờ khởi nghĩa tại vùng _______ (tỉnh Gia Lai ngày nay).',
        acceptedAnswers: [
          'Tây Sơn thượng đạo',
          'Tay Son thuong dao',
          'Tây Sơn',
          'Tay Son',
        ],
        caseSensitive: false,
        explanation:
          'Mùa xuân năm 1771, ba anh em nhà Tây Sơn lập căn cứ tại Tây Sơn thượng đạo (nay thuộc thị xã An Khê, tỉnh Gia Lai), nêu khẩu hiệu lấy của nhà giàu chia cho người nghèo.',
      },
      {
        type: 'FILL_IN_BLANK',
        difficulty: 'HARD',
        prompt:
          'Trong trận Chi Lăng tháng 10 năm 1427, chủ tướng viện binh nhà Minh là _______ đã bị nghĩa quân Lam Sơn phục kích chém đầu tại sườn núi Mã Yên.',
        acceptedAnswers: ['Liễu Thăng', 'Lieu Thang'],
        caseSensitive: false,
        explanation:
          'Ngày 10/10/1427, đạo quân chủ lực của nhà Minh do An Viễn hầu Liễu Thăng chỉ huy lọt vào trận địa mai phục tại ải Chi Lăng (Lạng Sơn) và bị tiêu diệt, Liễu Thăng tử trận dưới chân núi Mã Yên.',
      },
    ],
  },

  // =========================================================================
  // ĐỀ 5: Cách mạng Tháng Tám & Kháng chiến chống Pháp (1945 – 1954)
  // =========================================================================
  {
    title:
      'Luyện tập: Cách mạng Tháng Tám & Kháng chiến chống Pháp (1945 – 1954)',
    description:
      'Hệ thống hóa thời cơ "ngàn năm có một" của Cách mạng Tháng Tám 1945, sự ra đời của nước Việt Nam Dân chủ Cộng hòa và các chiến dịch bước ngoặt (Việt Bắc 1947, Biên giới 1950, Điện Biên Phủ 1954).',
    passingScorePercent: 70,
    timeLimitMinutes: 15,
    topicSlugs: ['lich-su-viet-nam'],
    questions: [
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'EASY',
        prompt:
          'Ngày 2 tháng 9 năm 1945, tại Quảng trường Ba Đình (Hà Nội), Chủ tịch Hồ Chí Minh đã thực hiện sự kiện lịch sử trọng đại nào?',
        options: [
          {
            id: 'a',
            text: 'Ra Lời kêu gọi toàn quốc kháng chiến.',
            isCorrect: false,
          },
          {
            id: 'b',
            text: 'Đọc bản Tuyên ngôn Độc lập, khai sinh nước Việt Nam Dân chủ Cộng hòa.',
            isCorrect: true,
          },
          {
            id: 'c',
            text: 'Kí kết Hiệp định Sơ bộ với đại diện Chính phủ Pháp.',
            isCorrect: false,
          },
          {
            id: 'd',
            text: 'Chủ trì Quốc dân Đại hội tại đình Tân Trào.',
            isCorrect: false,
          },
        ],
        explanation:
          'Ngày 2/9/1945, tại Quảng trường Ba Đình, Chủ tịch Hồ Chí Minh thay mặt Chính phủ lâm thời đọc Tuyên ngôn Độc lập, chính thức khai sinh nước Việt Nam Dân chủ Cộng hòa.',
      },
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'EASY',
        prompt:
          'Tổ chức tiền thân trực tiếp của Quân đội nhân dân Việt Nam được thành lập ngày 22 tháng 12 năm 1944 tại Cao Bằng có tên là gì?',
        options: [
          { id: 'a', text: 'Cứu quốc quân.', isCorrect: false },
          { id: 'b', text: 'Việt Nam Giải phóng quân.', isCorrect: false },
          {
            id: 'c',
            text: 'Đội Việt Nam Tuyên truyền Giải phóng quân.',
            isCorrect: true,
          },
          { id: 'd', text: 'Đội Tự vệ Đỏ.', isCorrect: false },
        ],
        explanation:
          'Ngày 22/12/1944, theo chỉ thị của Hồ Chí Minh, Đội Việt Nam Tuyên truyền Giải phóng quân (34 chiến sĩ, do Võ Nguyên Giáp chỉ huy) thành lập tại rừng Trần Hưng Đạo, Cao Bằng.',
      },
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'MEDIUM',
        prompt:
          'Chiến dịch nào đã mở ra bước ngoặt giúp quân ta giành quyền chủ động chiến lược trên chiến trường chính Bắc Bộ trong cuộc kháng chiến chống Pháp?',
        options: [
          {
            id: 'a',
            text: 'Chiến dịch Việt Bắc Thu – Đông 1947.',
            isCorrect: false,
          },
          {
            id: 'b',
            text: 'Chiến dịch Biên giới Thu – Đông 1950.',
            isCorrect: true,
          },
          {
            id: 'c',
            text: 'Chiến dịch Hòa Bình Đông – Xuân 1951 – 1952.',
            isCorrect: false,
          },
          {
            id: 'd',
            text: 'Chiến dịch Tây Bắc Thu – Đông 1952.',
            isCorrect: false,
          },
        ],
        explanation:
          'Chiến dịch Biên giới Thu – Đông 1950 do ta chủ động tiến công nhằm khai thông biên giới Việt – Trung, phá vỡ thế bao vây và giành quyền chủ động chiến lược trên chiến trường chính Bắc Bộ.',
      },
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'HARD',
        prompt:
          'Hội nghị Ban Chấp hành Trung ương Đảng lần thứ 8 (tháng 5/1941, tại Pác Bó) đã đề ra quyết sách chiến lược quan trọng nào?',
        options: [
          {
            id: 'a',
            text: 'Đặt nhiệm vụ giải phóng dân tộc lên hàng đầu và quyết định thành lập Mặt trận Việt Minh.',
            isCorrect: true,
          },
          {
            id: 'b',
            text: 'Phát động ngay Tổng khởi nghĩa vũ trang trên toàn cõi Đông Dương trong năm 1941.',
            isCorrect: false,
          },
          {
            id: 'c',
            text: 'Tạm hoãn đấu tranh chống phát xít Nhật để tập trung thực hiện cải cách ruộng đất.',
            isCorrect: false,
          },
          {
            id: 'd',
            text: 'Chuyển hướng đấu tranh sang hình thức nghị trường hợp pháp do Pháp cho phép.',
            isCorrect: false,
          },
        ],
        explanation:
          'Hội nghị Trung ương 8 (5/1941) do Nguyễn Ái Quốc chủ trì xác định mâu thuẫn chủ yếu là mâu thuẫn giữa dân tộc ta với đế quốc phát xít Pháp – Nhật, đặt nhiệm vụ giải phóng dân tộc lên hàng đầu và thành lập Mặt trận Việt Minh (19/5/1941).',
      },
      {
        type: 'TRUE_FALSE',
        difficulty: 'EASY',
        prompt:
          'Chiến dịch Điện Biên Phủ diễn ra trong 56 ngày đêm (từ 13/3 đến 7/5/1954), đập tan hoàn toàn Kế hoạch Na-va của thực dân Pháp.',
        correctAnswer: true,
        explanation:
          'Đúng. Trải qua 56 ngày đêm chiến đấu với 3 đợt tiến công, chiều ngày 7/5/1954 quân ta bắt sống tướng De Castries và toàn bộ bộ tham mưu, đập tan tập đoàn cứ điểm mạnh nhất Đông Dương và Kế hoạch Na-va.',
      },
      {
        type: 'TRUE_FALSE',
        difficulty: 'MEDIUM',
        prompt:
          'Theo Hiệp định Giơ-ne-vơ (21/7/1954), vĩ tuyến 17 là biên giới quốc gia vĩnh viễn chia cắt Việt Nam thành hai quốc gia riêng biệt.',
        correctAnswer: false,
        explanation:
          'Sai. Hiệp định Giơ-ne-vơ quy định vĩ tuyến 17 chỉ là giới tuyến quân sự tạm thời; các bên cam kết tiến tới thống nhất Việt Nam bằng cuộc tổng tuyển cử tự do vào tháng 7/1956.',
      },
      {
        type: 'MULTIPLE_CHOICE',
        difficulty: 'MEDIUM',
        prompt:
          'Quốc dân Đại hội Tân Trào (16 – 17/8/1945) đã thông qua những quyết định lịch sử nền tảng nào?',
        options: [
          {
            id: 'a',
            text: 'Tán thành chủ trương phát động Tổng khởi nghĩa giành chính quyền của Đảng.',
            isCorrect: true,
          },
          {
            id: 'b',
            text: 'Thông qua 10 chính sách lớn của Mặt trận Việt Minh.',
            isCorrect: true,
          },
          {
            id: 'c',
            text: 'Cử ra Ủy ban Dân tộc Giải phóng Việt Nam do Hồ Chí Minh làm Chủ tịch.',
            isCorrect: true,
          },
          {
            id: 'd',
            text: 'Quyết định phát động ngay chiến dịch Việt Bắc Thu – Đông 1947.',
            isCorrect: false,
          },
        ],
        explanation:
          'Quốc dân Đại hội Tân Trào mang tầm vóc như Quốc hội lâm thời, tán thành Tổng khởi nghĩa, thông qua 10 chính sách Việt Minh, cử Ủy ban Dân tộc Giải phóng Việt Nam và quy định Quốc kỳ (cờ đỏ sao vàng), Quốc ca (Tiến quân ca).',
      },
      {
        type: 'MULTIPLE_CHOICE',
        difficulty: 'HARD',
        prompt:
          'Những nguyên nhân nào khiến Đảng và Chủ tịch Hồ Chí Minh quyết định phát động Tổng khởi nghĩa vào tháng 8 năm 1945 được xem là chớp đúng "thời cơ ngàn năm có một"?',
        options: [
          {
            id: 'a',
            text: 'Phát xít Nhật đầu hàng Đồng minh không điều kiện (15/8/1945), quân Nhật ở Đông Dương rệu rã.',
            isCorrect: true,
          },
          {
            id: 'b',
            text: 'Chính phủ bù nhìn thân Nhật hoang mang, tê liệt và mất hoàn toàn khả năng điều hành.',
            isCorrect: true,
          },
          {
            id: 'c',
            text: 'Khởi nghĩa nổ ra và giành thắng lợi trước khi quân Đồng minh kịp kéo vào giải giáp quân Nhật.',
            isCorrect: true,
          },
          {
            id: 'd',
            text: 'Quân Pháp đã chính thức công nhận nền độc lập của Việt Nam từ đầu năm 1945.',
            isCorrect: false,
          },
        ],
        explanation:
          'Thời cơ "ngàn năm có một" chỉ tồn tại trong khoảng thời gian ngắn từ lúc Nhật đầu hàng Đồng minh (15/8/1945) đến trước khi quân Đồng minh (Tưởng, Anh) vào Đông Dương giải giáp quân Nhật.',
      },
      {
        type: 'ORDERING',
        difficulty: 'MEDIUM',
        prompt:
          'Sắp xếp các sự kiện giai đoạn 1945 – 1954 theo đúng trình tự thời gian:',
        items: [
          {
            id: 'i2',
            label: 'Lời kêu gọi toàn quốc kháng chiến của Chủ tịch Hồ Chí Minh',
          },
          { id: 'i4', label: 'Kí kết Hiệp định Giơ-ne-vơ về Đông Dương' },
          { id: 'i1', label: 'Hiệp định Sơ bộ được kí kết tại Hà Nội' },
          { id: 'i3', label: 'Chiến thắng Chiến dịch Việt Bắc Thu – Đông' },
        ],
        correctOrder: ['i1', 'i2', 'i3', 'i4'],
        explanation:
          'Trình tự đúng: Hiệp định Sơ bộ (6/3/1946) → Toàn quốc kháng chiến (19/12/1946) → Chiến dịch Việt Bắc Thu – Đông (cuối 1947) → Hiệp định Giơ-ne-vơ (21/7/1954).',
      },
      {
        type: 'MATCHING',
        difficulty: 'MEDIUM',
        prompt:
          'Nối tên các chiến dịch chống Pháp với ý nghĩa chiến lược cốt lõi:',
        leftItems: [
          { id: 'l1', label: 'Việt Bắc Thu – Đông 1947' },
          { id: 'l2', label: 'Biên giới Thu – Đông 1950' },
          { id: 'l3', label: 'Đông – Xuân 1953 – 1954' },
          { id: 'l4', label: 'Điện Biên Phủ 1954' },
        ],
        rightItems: [
          {
            id: 'r2',
            label:
              'Khai thông biên giới Việt – Trung, giành quyền chủ động trên chiến trường chính',
          },
          {
            id: 'r4',
            label:
              'Đập tan hoàn toàn Kế hoạch Na-va, tạo cơ sở quyết định kí Hiệp định Giơ-ne-vơ',
          },
          {
            id: 'r1',
            label:
              'Đánh bại chiến lược "đánh nhanh, thắng nhanh" của Pháp, bảo vệ cơ quan đầu não',
          },
          {
            id: 'r3',
            label:
              'Phân tán khối cơ động chiến lược của Pháp ra nhiều hướng trên toàn Đông Dương',
          },
        ],
        correctPairs: [
          { leftId: 'l1', rightId: 'r1' },
          { leftId: 'l2', rightId: 'r2' },
          { leftId: 'l3', rightId: 'r3' },
          { leftId: 'l4', rightId: 'r4' },
        ],
        explanation:
          'Việt Bắc 1947 phá sản "đánh nhanh thắng nhanh"; Biên giới 1950 giành quyền chủ động; Đông – Xuân 1953 – 1954 xé lẻ lực lượng Pháp; Điện Biên Phủ 1954 kết thúc quyết định cuộc chiến tranh.',
      },
      {
        type: 'FILL_IN_BLANK',
        difficulty: 'EASY',
        prompt:
          'Trong Tổng khởi nghĩa tháng Tám năm 1945, Hà Nội giành chính quyền thắng lợi vào ngày _______ (ghi dạng dd/mm/yyyy).',
        acceptedAnswers: ['19/8/1945', '19/08/1945', '19-8-1945', '19/8'],
        caseSensitive: false,
        explanation:
          'Ba đô thị lớn giành chính quyền liên tiếp: Hà Nội (19/8/1945), Huế (23/8/1945) và Sài Gòn (25/8/1945). Ngày 19/8 trở thành ngày kỉ niệm Cách mạng Tháng Tám.',
      },
      {
        type: 'FILL_IN_BLANK',
        difficulty: 'HARD',
        prompt:
          'Trước khi toàn quốc kháng chiến bùng nổ cuối năm 1946, để kéo dài thời gian hòa hoãn xây dựng lực lượng, Chủ tịch Hồ Chí Minh đã kí bản _______ với Chính phủ Pháp vào ngày 14/9/1946.',
        acceptedAnswers: [
          'Tạm ước',
          'Tam uoc',
          'Tạm ước 14/9',
          'Tạm ước Việt - Pháp',
        ],
        caseSensitive: false,
        explanation:
          'Ngày 14/9/1946 tại Pháp, Chủ tịch Hồ Chí Minh kí bản Tạm ước với đại diện Chính phủ Pháp (Moutet), tiếp tục nhân nhượng một số quyền lợi kinh tế – văn hóa để có thêm thời gian chuẩn bị kháng chiến (một số nguồn ghi rạng sáng 15/9).',
      },
    ],
  },

  // =========================================================================
  // ĐỀ 6: Kháng chiến chống Mỹ & Công cuộc Đổi Mới (1954 – nay)
  // =========================================================================
  {
    title: 'Luyện tập: Kháng chiến chống Mỹ & Công cuộc Đổi Mới (1954 – nay)',
    description:
      'Đánh giá kiến thức từ phong trào Đồng khởi, các chiến thắng đánh bại chiến lược chiến tranh của Mỹ, Đại thắng Mùa Xuân 1975, thống nhất đất nước đến đường lối Đổi Mới (1986) và hội nhập quốc tế.',
    passingScorePercent: 70,
    timeLimitMinutes: 15,
    topicSlugs: ['lich-su-viet-nam'],
    questions: [
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'EASY',
        prompt:
          'Chiến dịch lịch sử kết thúc toàn thắng cuộc kháng chiến chống Mỹ, cứu nước ngày 30 tháng 4 năm 1975 mang tên là gì?',
        options: [
          { id: 'a', text: 'Chiến dịch Tây Nguyên.', isCorrect: false },
          { id: 'b', text: 'Chiến dịch Huế – Đà Nẵng.', isCorrect: false },
          { id: 'c', text: 'Chiến dịch Hồ Chí Minh.', isCorrect: true },
          { id: 'd', text: 'Chiến dịch Đường 9 – Nam Lào.', isCorrect: false },
        ],
        explanation:
          'Chiến dịch Hồ Chí Minh (26 – 30/4/1975) là đỉnh cao của cuộc Tổng tiến công và nổi dậy Mùa Xuân 1975. Trưa 30/4/1975, quân giải phóng tiến vào Dinh Độc Lập, giải phóng hoàn toàn miền Nam.',
      },
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'EASY',
        prompt:
          'Đường lối Đổi Mới toàn diện đất nước do Đảng Cộng sản Việt Nam đề ra tại Đại hội đại biểu toàn quốc lần thứ VI vào thời điểm nào?',
        options: [
          { id: 'a', text: 'Tháng 12 năm 1976.', isCorrect: false },
          { id: 'b', text: 'Tháng 12 năm 1986.', isCorrect: true },
          { id: 'c', text: 'Tháng 6 năm 1991.', isCorrect: false },
          { id: 'd', text: 'Tháng 7 năm 1995.', isCorrect: false },
        ],
        explanation:
          'Tháng 12/1986, Đại hội VI của Đảng Cộng sản Việt Nam đề ra đường lối Đổi Mới toàn diện, trọng tâm là đổi mới kinh tế: xóa bỏ cơ chế tập trung quan liêu bao cấp, phát triển kinh tế nhiều thành phần định hướng XHCN.',
      },
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'MEDIUM',
        prompt:
          'Phong trào "Đồng khởi" (1959 – 1960), tiêu biểu ở Bến Tre ngày 17/1/1960, đã tạo ra bước ngoặt nào cho cách mạng miền Nam?',
        options: [
          {
            id: 'a',
            text: 'Chuyển cách mạng miền Nam từ thế giữ gìn lực lượng sang thế tiến công.',
            isCorrect: true,
          },
          {
            id: 'b',
            text: 'Buộc Mỹ phải kí Hiệp định Pa-ri rút toàn bộ quân đội về nước.',
            isCorrect: false,
          },
          {
            id: 'c',
            text: 'Đánh bại hoàn toàn chiến lược "Chiến tranh cục bộ" của Mỹ.',
            isCorrect: false,
          },
          {
            id: 'd',
            text: 'Mở màn trực tiếp cho Chiến dịch Tây Nguyên năm 1975.',
            isCorrect: false,
          },
        ],
        explanation:
          'Dưới ánh sáng của Nghị quyết 15 (1/1959), phong trào Đồng khởi làm tan rã từng mảng bộ máy chính quyền cơ sở của Mỹ – Diệm, chuyển cách mạng miền Nam sang thế tiến công chiến lược.',
      },
      {
        type: 'SINGLE_CHOICE',
        difficulty: 'HARD',
        prompt:
          'Thắng lợi nào năm 1972 đã buộc Chính phủ Mỹ phải kí kết Hiệp định Pa-ri (27/1/1973) chấm dứt chiến tranh, lập lại hòa bình ở Việt Nam?',
        options: [
          { id: 'a', text: 'Trận Ấp Bắc (2/1/1963).', isCorrect: false },
          {
            id: 'b',
            text: 'Trận "Điện Biên Phủ trên không" trong 12 ngày đêm cuối tháng 12/1972.',
            isCorrect: true,
          },
          {
            id: 'c',
            text: 'Tổng tiến công và nổi dậy Xuân Mậu Thân (1968).',
            isCorrect: false,
          },
          {
            id: 'd',
            text: 'Chiến thắng Phước Long (1/1975).',
            isCorrect: false,
          },
        ],
        explanation:
          'Từ 18/12 đến 29/12/1972, quân dân miền Bắc đánh bại cuộc tập kích chiến lược bằng máy bay B-52 của Mỹ vào Hà Nội, Hải Phòng ("Điện Biên Phủ trên không"), trực tiếp buộc Mỹ phải kí Hiệp định Pa-ri ngày 27/1/1973.',
      },
      {
        type: 'TRUE_FALSE',
        difficulty: 'EASY',
        prompt:
          'Ngày 2 tháng 7 năm 1976, Quốc hội khóa VI quyết định đổi tên nước ta thành Cộng hòa xã hội chủ nghĩa Việt Nam.',
        correctAnswer: true,
        explanation:
          'Đúng. Sau cuộc Tổng tuyển cử bầu Quốc hội chung cả nước (25/4/1976), tại kì họp đầu tiên ngày 2/7/1976, Quốc hội khóa VI quyết định đổi tên nước thành Cộng hòa xã hội chủ nghĩa Việt Nam.',
      },
      {
        type: 'TRUE_FALSE',
        difficulty: 'MEDIUM',
        prompt:
          'Việt Nam gia nhập Tổ chức Thương mại Thế giới (WTO) vào năm 1995, cùng năm với việc gia nhập ASEAN.',
        correctAnswer: false,
        explanation:
          'Sai. Năm 1995 Việt Nam gia nhập ASEAN (28/7/1995) và bình thường hóa quan hệ ngoại giao với Mỹ (11/7/1995). Việt Nam chính thức trở thành thành viên thứ 150 của WTO vào ngày 11/1/2007.',
      },
      {
        type: 'MULTIPLE_CHOICE',
        difficulty: 'MEDIUM',
        prompt:
          'Những nội dung trọng tâm nào thuộc đường lối Đổi Mới kinh tế của Việt Nam từ năm 1986 đến nay?',
        options: [
          {
            id: 'a',
            text: 'Xóa bỏ cơ chế tập trung, quan liêu, bao cấp.',
            isCorrect: true,
          },
          {
            id: 'b',
            text: 'Phát triển nền kinh tế hàng hóa nhiều thành phần định hướng xã hội chủ nghĩa.',
            isCorrect: true,
          },
          {
            id: 'c',
            text: 'Chủ động mở rộng quan hệ đối ngoại và hội nhập kinh tế quốc tế.',
            isCorrect: true,
          },
          {
            id: 'd',
            text: 'Đóng cửa nền kinh tế, hạn chế hoàn toàn giao thương với khu vực và thế giới.',
            isCorrect: false,
          },
        ],
        explanation:
          'Đổi Mới (từ Đại hội VI, 12/1986) chuyển sang cơ chế thị trường định hướng XHCN, thừa nhận đa dạng hình thức sở hữu và mở cửa hội nhập sâu rộng với thế giới.',
      },
      {
        type: 'MULTIPLE_CHOICE',
        difficulty: 'HARD',
        prompt:
          'Những cột mốc đối ngoại và hội nhập quốc tế tiêu biểu nào diễn ra trong giai đoạn từ năm 1977 đến năm 2007?',
        options: [
          {
            id: 'a',
            text: 'Gia nhập Liên Hợp Quốc (20/9/1977).',
            isCorrect: true,
          },
          {
            id: 'b',
            text: 'Bình thường hóa quan hệ ngoại giao Việt Nam – Hoa Kỳ (11/7/1995).',
            isCorrect: true,
          },
          { id: 'c', text: 'Gia nhập ASEAN (28/7/1995).', isCorrect: true },
          {
            id: 'd',
            text: 'Kí kết Hiệp định Giơ-ne-vơ về Đông Dương (21/7/1954).',
            isCorrect: false,
          },
        ],
        explanation:
          'Việt Nam gia nhập Liên Hợp Quốc năm 1977, bình thường hóa quan hệ Việt – Mỹ (11/7/1995), gia nhập ASEAN (28/7/1995) và gia nhập WTO (11/1/2007). Hiệp định Giơ-ne-vơ thuộc năm 1954.',
      },
      {
        type: 'ORDERING',
        difficulty: 'MEDIUM',
        prompt:
          'Sắp xếp các sự kiện lịch sử từ 1959 đến 1976 theo đúng thứ tự thời gian:',
        items: [
          {
            id: 'i4',
            label: 'Tổng tuyển cử bầu Quốc hội chung cả nước (khóa VI)',
          },
          { id: 'i2', label: 'Tổng tiến công và nổi dậy Xuân Mậu Thân' },
          {
            id: 'i1',
            label: 'Nghị quyết Trung ương lần thứ 15 mở đường cho Đồng khởi',
          },
          {
            id: 'i3',
            label: 'Chiến thắng giải phóng Buôn Ma Thuột mở màn Xuân 1975',
          },
        ],
        correctOrder: ['i1', 'i2', 'i3', 'i4'],
        explanation:
          'Trình tự đúng: Nghị quyết 15 (1/1959) → Xuân Mậu Thân (1968) → Giải phóng Buôn Ma Thuột (10/3/1975) → Tổng tuyển cử thống nhất nhà nước (25/4/1976).',
      },
      {
        type: 'MATCHING',
        difficulty: 'MEDIUM',
        prompt:
          'Nối các thắng lợi quân sự miền Nam với chiến lược chiến tranh của Mỹ mà chúng trực tiếp giáng đòn đánh bại:',
        leftItems: [
          { id: 'l1', label: 'Trận Ấp Bắc (2/1/1963)' },
          { id: 'l2', label: 'Xuân Mậu Thân (1968)' },
          { id: 'l3', label: 'Điện Biên Phủ trên không (1972)' },
          { id: 'l4', label: 'Đại thắng Mùa Xuân (1975)' },
        ],
        rightItems: [
          {
            id: 'r3',
            label:
              'Góp phần đánh bại "Việt Nam hóa chiến tranh", buộc Mỹ kí Hiệp định Pa-ri',
          },
          {
            id: 'r1',
            label:
              'Mở đầu phá sản chiến thuật "trực thăng vận", "thiết xa vận" của "Chiến tranh đặc biệt"',
          },
          {
            id: 'r4',
            label:
              'Chấm dứt hoàn toàn cuộc chiến tranh xâm lược, thống nhất đất nước',
          },
          {
            id: 'r2',
            label:
              'Làm lung lay tận gốc và buộc Mỹ thừa nhận thất bại "Chiến tranh cục bộ"',
          },
        ],
        correctPairs: [
          { leftId: 'l1', rightId: 'r1' },
          { leftId: 'l2', rightId: 'r2' },
          { leftId: 'l3', rightId: 'r3' },
          { leftId: 'l4', rightId: 'r4' },
        ],
        explanation:
          'Ấp Bắc (1963) đánh dấu bước phá sản của "Chiến tranh đặc biệt"; Mậu Thân (1968) làm phá sản "Chiến tranh cục bộ"; Điện Biên Phủ trên không (1972) buộc Mỹ kí Hiệp định Pa-ri; Đại thắng Mùa Xuân (1975) thống nhất đất nước.',
      },
      {
        type: 'FILL_IN_BLANK',
        difficulty: 'EASY',
        prompt:
          'Ngày 11 tháng 1 năm 2007, Việt Nam chính thức trở thành thành viên thứ 150 của tổ chức thương mại toàn cầu có tên viết tắt là _______.',
        acceptedAnswers: [
          'WTO',
          'Tổ chức Thương mại Thế giới',
          'To chuc Thuong mai The gioi',
        ],
        caseSensitive: false,
        explanation:
          'Ngày 11/1/2007 đánh dấu cột mốc hội nhập kinh tế quốc tế sâu rộng khi Việt Nam chính thức trở thành thành viên thứ 150 của Tổ chức Thương mại Thế giới (WTO).',
      },
      {
        type: 'FILL_IN_BLANK',
        difficulty: 'HARD',
        prompt:
          'Ngày 10 tháng 3 năm 1975, quân ta giành thắng lợi then chốt tại thị xã _______, mở màn cho Chiến dịch Tây Nguyên và cuộc Tổng tiến công và nổi dậy Mùa Xuân 1975.',
        acceptedAnswers: ['Buôn Ma Thuột', 'Buon Ma Thuot', 'BMT'],
        caseSensitive: false,
        explanation:
          'Chiến thắng Buôn Ma Thuột (10/3/1975) làm rung chuyển toàn bộ hệ thống phòng thủ của đối phương ở Tây Nguyên, tạo phản ứng dây chuyền dẫn tới Chiến dịch Huế – Đà Nẵng và Chiến dịch Hồ Chí Minh.',
      },
    ],
  },
];
