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

export const WORLD_AND_REVIEW_PRACTICE_QUIZZES: readonly EnrichmentQuizSpec[] =
  [
    // =========================================================================
    // ĐỀ 1: VĂN MINH CỔ ĐẠI PHƯƠNG ĐÔNG & HY LẠP – LA MÃ (4E / 5M / 3H)
    // =========================================================================
    {
      title: 'Luyện tập: Văn minh Cổ đại Phương Đông & Hy Lạp – La Mã',
      description:
        'Ôn luyện trọng tâm thành tựu tiêu biểu của các nền văn minh Ai Cập, Lưỡng Hà, Ấn Độ, Trung Hoa và Hy Lạp – La Mã cổ đại theo chương trình SGK Lịch sử 10 GDPT 2018.',
      passingScorePercent: 70,
      timeLimitMinutes: 15,
      topicSlugs: ['lich-su-the-gioi'],
      questions: [
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'EASY',
          prompt:
            'Nền văn minh Ai Cập cổ đại hình thành và phát triển gắn liền với lưu vực con sông lớn nào?',
          options: [
            { id: 'a', text: 'Sông Hoàng Hà', isCorrect: false },
            { id: 'b', text: 'Sông Nin', isCorrect: true },
            {
              id: 'c',
              text: 'Sông Tigris và sông Euphrates',
              isCorrect: false,
            },
            { id: 'd', text: 'Sông Ấn và sông Hằng', isCorrect: false },
          ],
          explanation:
            'Theo SGK Lịch sử 10 (GDPT 2018, Bài 5), nền văn minh Ai Cập cổ đại ra đời ở lưu vực sông Nin (Đông Bắc châu Phi); nguồn phù sa bồi đắp hằng năm tạo điều kiện phát triển nông nghiệp và cư dân sớm sáng tạo lịch 365 ngày.',
        },
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'MEDIUM',
          prompt:
            'Bộ luật thành văn cổ nhất còn được bảo tồn gần như nguyên vẹn của khu vực Lưỡng Hà cổ đại (ban hành khoảng năm 1750 TCN) là bộ luật nào?',
          options: [
            { id: 'a', text: 'Luật 12 bảng', isCorrect: false },
            { id: 'b', text: 'Bộ luật Manu', isCorrect: false },
            { id: 'c', text: 'Bộ luật Hammurabi', isCorrect: true },
            { id: 'd', text: 'Bộ luật Justinian', isCorrect: false },
          ],
          explanation:
            'Bộ luật Hammurabi được vua Babylon là Hammurabi (trị vì khoảng 1792 – 1750 TCN) cho khắc bằng chữ hình nêm trên bia đá bazan. Luật 12 bảng là của La Mã (~450 TCN). (SGK Lịch sử 10 GDPT 2018).',
        },
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'MEDIUM',
          prompt:
            'Loại chữ viết cổ nhất của Trung Hoa thời nhà Thương (khoảng thế kỷ XVI – XI TCN), được khắc trên mai rùa và xương thú để bói toán, có tên gọi là gì?',
          options: [
            { id: 'a', text: 'Chữ hình nêm', isCorrect: false },
            { id: 'b', text: 'Chữ tượng hình trên giấy cói', isCorrect: false },
            { id: 'c', text: 'Chữ giáp cốt', isCorrect: true },
            { id: 'd', text: 'Chữ Phạn (Sanskrit)', isCorrect: false },
          ],
          explanation:
            'Chữ giáp cốt xuất hiện và phát triển mạnh dưới thời nhà Thương ở lưu vực sông Hoàng Hà, là tiền thân của chữ Hán. Chữ hình nêm thuộc văn minh Lưỡng Hà (~3200 TCN). (SGK Lịch sử 10 GDPT 2018, Bài 5).',
        },
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'HARD',
          prompt:
            'Cuộc cải cách năm 508 TCN tại thành bang Athens (Hy Lạp cổ đại) đã tái phân chia dân cư theo địa bàn nhằm hạn chế quyền lực quý tộc và đặt nền móng cho thể chế dân chủ thuộc về nhà chính trị nào?',
          options: [
            { id: 'a', text: 'Cleisthenes', isCorrect: true },
            { id: 'b', text: 'Julius Caesar', isCorrect: false },
            { id: 'c', text: 'Hammurabi', isCorrect: false },
            { id: 'd', text: 'Titus', isCorrect: false },
          ],
          explanation:
            'Năm 508 TCN, Cleisthenes tiến hành cải cách hành chính tại Athens, chia lại đơn vị cư trú theo lãnh thổ thay vì huyết thống bộ lạc, tạo nền tảng vững chắc cho nền dân chủ chủ nô Athens thời cổ đại.',
        },
        {
          type: 'TRUE_FALSE',
          difficulty: 'EASY',
          prompt:
            'Thế vận hội Olympic cổ đại được tổ chức lần đầu tiên vào năm 776 TCN tại Olympia (Hy Lạp) nhằm tôn vinh thần Zeus.',
          correctAnswer: true,
          explanation:
            'Đúng. Từ năm 776 TCN, đại hội thể thao Olympic cổ đại diễn ra định kỳ 4 năm một lần tại thánh địa Olympia để tôn vinh thần Zeus và đề cao tinh thần hòa bình giữa các thành bang Hy Lạp. (SGK Lịch sử 10 GDPT 2018, Bài 6).',
        },
        {
          type: 'TRUE_FALSE',
          difficulty: 'MEDIUM',
          prompt:
            'Đấu trường Colosseum là công trình kiến trúc do người Hy Lạp cổ đại xây dựng trên đồi Acropolis vào thế kỷ V TCN để thờ nữ thần Athena.',
          correctAnswer: false,
          explanation:
            'Sai. Công trình thờ nữ thần Athena trên đồi Acropolis ở Athens là đền Parthenon (xây dựng khoảng 447 – 432 TCN). Đấu trường Colosseum thuộc Đế quốc La Mã, khánh thành năm 80 SCN dưới thời Hoàng đế Titus. (SGK Lịch sử 10 GDPT 2018, Bài 6).',
        },
        {
          type: 'MULTIPLE_CHOICE',
          difficulty: 'MEDIUM',
          prompt:
            'Chọn tất cả những thành tựu thuộc nhóm "Tứ đại phát minh" của nền văn minh Trung Hoa thời cổ – trung đại:',
          options: [
            { id: 'a', text: 'Kỹ thuật làm giấy', isCorrect: true },
            { id: 'b', text: 'La bàn', isCorrect: true },
            { id: 'c', text: 'Thuốc súng', isCorrect: true },
            { id: 'd', text: 'Hệ chữ số thập phân gồm số 0', isCorrect: false },
          ],
          explanation:
            'Tứ đại phát minh của Trung Hoa cổ – trung đại gồm kỹ thuật làm giấy, kỹ thuật in, la bàn và thuốc súng. Hệ chữ số thập phân (trong đó có số 0) là đóng góp tiêu biểu của văn minh Ấn Độ cổ đại. (SGK Lịch sử 10 GDPT 2018, Bài 5).',
        },
        {
          type: 'MULTIPLE_CHOICE',
          difficulty: 'HARD',
          prompt:
            'Chọn những đặc điểm chung nổi bật của các nền văn minh cổ đại phương Đông (Ai Cập, Lưỡng Hà, Ấn Độ, Trung Hoa):',
          options: [
            {
              id: 'a',
              text: 'Hình thành và phát triển trên lưu vực các dòng sông lớn',
              isCorrect: true,
            },
            {
              id: 'b',
              text: 'Kinh tế nông nghiệp tưới tiêu giữ vai trò nền tảng',
              isCorrect: true,
            },
            {
              id: 'c',
              text: 'Tổ chức nhà nước phổ biến theo thể chế quân chủ chuyên chế cổ đại',
              isCorrect: true,
            },
            {
              id: 'd',
              text: 'Nền kinh tế chủ yếu dựa vào thủ công nghiệp và thương mại đường biển Địa Trung Hải',
              isCorrect: false,
            },
          ],
          explanation:
            'Các nền văn minh phương Đông cổ đại gắn với lưu vực sông lớn, sản xuất nông nghiệp và mô hình quân chủ chuyên chế tập quyền. Kinh tế thương nghiệp biển Địa Trung Hải và mô hình thành bang dân chủ là đặc trưng của Hy Lạp – La Mã cổ đại. (SGK Lịch sử 10 GDPT 2018, Bài 5–6).',
        },
        {
          type: 'ORDERING',
          difficulty: 'HARD',
          prompt:
            'Sắp xếp các mốc thành tựu văn minh cổ đại sau theo đúng trình tự thời gian từ sớm nhất đến muộn nhất:',
          items: [
            {
              id: 'olympic',
              label:
                'Tổ chức Thế vận hội Olympic cổ đại lần đầu tiên tại Hy Lạp',
            },
            {
              id: 'cuneiform',
              label:
                'Chữ viết hình nêm xuất hiện trên phiến đất sét ở Lưỡng Hà',
            },
            {
              id: 'twelve-tables',
              label: 'Cộng hòa La Mã ban hành bộ Luật 12 bảng',
            },
            {
              id: 'hammurabi',
              label: 'Vương quốc Babylon ban hành Bộ luật Hammurabi',
            },
          ],
          correctOrder: ['cuneiform', 'hammurabi', 'olympic', 'twelve-tables'],
          explanation:
            'Thứ tự đúng: Chữ viết hình nêm ở Lưỡng Hà (~3200 TCN) → Bộ luật Hammurabi (~1750 TCN) → Thế vận hội Olympic cổ đại (776 TCN) → Luật 12 bảng của La Mã (~450 TCN). (SGK Lịch sử 10 GDPT 2018).',
        },
        {
          type: 'MATCHING',
          difficulty: 'MEDIUM',
          prompt:
            'Nối mỗi nền văn minh cổ đại ở cột trái với thành tựu tiêu biểu tương ứng ở cột phải:',
          leftItems: [
            { id: 'egypt', label: 'Ai Cập cổ đại' },
            { id: 'mesopotamia', label: 'Lưỡng Hà cổ đại' },
            { id: 'india', label: 'Ấn Độ cổ đại' },
            { id: 'rome', label: 'La Mã cổ đại' },
          ],
          rightItems: [
            { id: 'r-india', label: 'Kinh Veda và hệ chữ số gồm số 0' },
            { id: 'r-rome', label: 'Luật 12 bảng và Đấu trường Colosseum' },
            {
              id: 'r-egypt',
              label: 'Kim tự tháp Giza và lịch 365 ngày theo sông Nin',
            },
            { id: 'r-meso', label: 'Chữ hình nêm và Bộ luật Hammurabi' },
          ],
          correctPairs: [
            { leftId: 'egypt', rightId: 'r-egypt' },
            { leftId: 'mesopotamia', rightId: 'r-meso' },
            { leftId: 'india', rightId: 'r-india' },
            { leftId: 'rome', rightId: 'r-rome' },
          ],
          explanation:
            'Ai Cập nổi bật với Kim tự tháp và Dương lịch cổ 365 ngày; Lưỡng Hà với chữ hình nêm và luật Hammurabi (~1750 TCN); Ấn Độ với Kinh Veda (~1500 – 500 TCN) và hệ thập phân; La Mã với Luật 12 bảng (~450 TCN) và Colosseum (80 SCN). (SGK Lịch sử 10 GDPT 2018).',
        },
        {
          type: 'FILL_IN_BLANK',
          difficulty: 'EASY',
          prompt:
            'Điền tên dòng sông gắn liền với sự hình thành và phát triển của nền văn minh Ai Cập cổ đại: "Sông ____".',
          acceptedAnswers: [
            'Nin',
            'nin',
            'Nile',
            'nile',
            'sông Nin',
            'song Nin',
            'sông Nile',
            'song Nile',
          ],
          caseSensitive: false,
          explanation:
            'Sông Nin chảy qua vùng Đông Bắc châu Phi, cung cấp nước ngọt, phù sa và tuyến giao thương tự nhiên tạo nên nền văn minh Ai Cập cổ đại rực rỡ. (SGK Lịch sử 10 GDPT 2018, Bài 5).',
        },
        {
          type: 'FILL_IN_BLANK',
          difficulty: 'EASY',
          prompt:
            'Điền tên ngôi đền thờ nữ thần Athena trên đỉnh đồi Acropolis (Athens), đỉnh cao kiến trúc cổ điển Hy Lạp: "Đền ____".',
          acceptedAnswers: [
            'Parthenon',
            'đền Parthenon',
            'den Parthenon',
            'Pác-tê-nông',
            'Pac-te-nong',
            'đền Pác-tê-nông',
            'den Pac-te-nong',
          ],
          caseSensitive: false,
          explanation:
            'Đền Parthenon được xây dựng vào thế kỷ V TCN (khoảng 447 – 432 TCN) dưới thời Pericles trên đồi Acropolis ở Athens, là kiệt tác kiến trúc Hy Lạp cổ đại. (SGK Lịch sử 10 GDPT 2018, Bài 6).',
        },
      ],
    },

    // =========================================================================
    // ĐỀ 2: PHỤC HƯNG, PHÁT KIẾN ĐỊA LÝ & CMCN (4E / 5M / 3H)
    // =========================================================================
    {
      title:
        'Luyện tập: Phục Hưng, Phát kiến địa lý & Các cuộc Cách mạng Công nghiệp',
      description:
        'Củng cố kiến thức về phong trào Văn hóa Phục hưng, các cuộc phát kiến địa lý thế kỷ XV–XVI và bốn cuộc Cách mạng Công nghiệp theo SGK Lịch sử 10 GDPT 2018.',
      passingScorePercent: 70,
      timeLimitMinutes: 15,
      topicSlugs: ['lich-su-the-gioi'],
      questions: [
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'EASY',
          prompt:
            'Nhà hàng hải nào đã dẫn đầu đoàn thuyền vượt Đại Tây Dương từ Tây Ban Nha và đặt chân đến châu Mỹ vào ngày 12/10/1492?',
          options: [
            { id: 'a', text: 'Bartolomeu Dias', isCorrect: false },
            { id: 'b', text: 'Vasco da Gama', isCorrect: false },
            { id: 'c', text: 'Christopher Columbus', isCorrect: true },
            { id: 'd', text: 'Ferdinand Magellan', isCorrect: false },
          ],
          explanation:
            'Christopher Columbus khởi hành từ Tây Ban Nha ngày 3/8/1492 và đặt chân tới một hòn đảo thuộc quần đảo Bahamas (châu Mỹ) ngày 12/10/1492, mở đầu cho việc khám phá Tân Thế giới.',
        },
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'EASY',
          prompt:
            'Phát minh nào của James Watt vào năm 1784 được xem là biểu tượng mở màn cho cuộc Cách mạng công nghiệp lần thứ nhất?',
          options: [
            { id: 'a', text: 'Động cơ hơi nước hoàn thiện', isCorrect: true },
            { id: 'b', text: 'Động cơ đốt trong dùng xăng', isCorrect: false },
            { id: 'c', text: 'Máy tính điện tử kỹ thuật số', isCorrect: false },
            { id: 'd', text: 'Mạng truyền thông ARPANET', isCorrect: false },
          ],
          explanation:
            'Năm 1784, James Watt cải tiến và hoàn thiện động cơ hơi nước, giúp các nhà máy thoát khỏi sự phụ thuộc vào nguồn thủy năng và thúc đẩy cơ giới hóa sản xuất, giao thông đường sắt – tàu thủy. (SGK Lịch sử 10 GDPT 2018, Bài 7).',
        },
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'MEDIUM',
          prompt:
            'Nhà thiên văn học người Ba Lan nào đã xuất bản tác phẩm "Về chuyển động quay của các thiên thể" (1543), đề xuất mô hình vũ trụ Nhật tâm?',
          options: [
            { id: 'a', text: 'Galileo Galilei', isCorrect: false },
            { id: 'b', text: 'Nicolaus Copernicus', isCorrect: true },
            { id: 'c', text: 'Dante Alighieri', isCorrect: false },
            { id: 'd', text: 'Miguel de Cervantes', isCorrect: false },
          ],
          explanation:
            'Năm 1543, Nicolaus Copernicus (1473 – 1543) công bố tác phẩm "De revolutionibus orbium coelestium" (Về chuyển động quay của các thiên thể), khẳng định Mặt Trời là trung tâm, thách thức thuyết Địa tâm truyền thống.',
        },
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'HARD',
          prompt:
            'Cuộc Cách mạng công nghiệp nào gắn liền với bước chuyển sang tự động hóa sản xuất, sự ra đời của máy tính điện tử ENIAC (1946) và mạng ARPANET (1969)?',
          options: [
            {
              id: 'a',
              text: 'Cách mạng công nghiệp lần thứ nhất',
              isCorrect: false,
            },
            {
              id: 'b',
              text: 'Cách mạng công nghiệp lần thứ hai',
              isCorrect: false,
            },
            {
              id: 'c',
              text: 'Cách mạng công nghiệp lần thứ ba',
              isCorrect: true,
            },
            {
              id: 'd',
              text: 'Cách mạng công nghiệp lần thứ tư',
              isCorrect: false,
            },
          ],
          explanation:
            'Cách mạng công nghiệp lần thứ ba (bắt đầu từ nửa sau thế kỷ XX) gắn với điện tử, bán dẫn, tự động hóa, máy tính điện tử (ENIAC năm 1946) và Internet (tiền thân là ARPANET năm 1969). (SGK Lịch sử 10 GDPT 2018, Bài 8).',
        },
        {
          type: 'TRUE_FALSE',
          difficulty: 'EASY',
          prompt:
            'Leonardo da Vinci (1452 – 1519) là thiên tài toàn năng thời Phục hưng Ý, tác giả của hai kiệt tác hội họa "Mona Lisa" và "Bữa ăn tối cuối cùng".',
          correctAnswer: true,
          explanation:
            'Đúng. Leonardo da Vinci vừa là họa sĩ, điêu khắc gia, kiến trúc sư vừa là nhà khoa học – kỹ sư tiêu biểu thời Phục hưng Ý, nổi tiếng với "Mona Lisa", "Bữa ăn tối cuối cùng" và "Người Vitruvius". (SGK Lịch sử 10 GDPT 2018, Bài 6).',
        },
        {
          type: 'TRUE_FALSE',
          difficulty: 'MEDIUM',
          prompt:
            'Trong chuyến hải trình vòng quanh Trái Đất (1519 – 1522), chính Ferdinand Magellan đã chỉ huy con tàu Victoria cập bến trở về Tây Ban Nha.',
          correctAnswer: false,
          explanation:
            'Sai. Ferdinand Magellan tử trận vào tháng 4/1521 trong trận Mactan ở Philippines. Người thay ông chỉ huy con tàu duy nhất còn lại là Victoria cập bến Tây Ban Nha ngày 6/9/1522 là Juan Sebastián Elcano.',
        },
        {
          type: 'MULTIPLE_CHOICE',
          difficulty: 'MEDIUM',
          prompt:
            'Chọn tất cả những danh nhân tiêu biểu của phong trào Văn hóa Phục hưng châu Âu (thế kỷ XIV – XVII):',
          options: [
            {
              id: 'a',
              text: 'William Shakespeare (tác giả bi kịch Hamlet)',
              isCorrect: true,
            },
            {
              id: 'b',
              text: 'Miguel de Cervantes (tác giả tiểu thuyết Don Quixote)',
              isCorrect: true,
            },
            {
              id: 'c',
              text: 'Michelangelo (tác giả tượng David và Pietà)',
              isCorrect: true,
            },
            {
              id: 'd',
              text: 'Karl Benz (người chế tạo ô tô chạy động cơ đốt trong)',
              isCorrect: false,
            },
          ],
          explanation:
            'Michelangelo (1475 – 1564), Cervantes (1547 – 1616) và Shakespeare (1564 – 1616) là các bậc thầy văn học – nghệ thuật thời Phục hưng. Karl Benz là kỹ sư gắn với Cách mạng công nghiệp lần thứ hai (ô tô năm 1886).',
        },
        {
          type: 'MULTIPLE_CHOICE',
          difficulty: 'HARD',
          prompt:
            'Chọn những công nghệ cốt lõi đặc trưng cho cuộc Cách mạng công nghiệp lần thứ tư (4.0) từ đầu thế kỷ XXI:',
          options: [
            { id: 'a', text: 'Trí tuệ nhân tạo (AI)', isCorrect: true },
            { id: 'b', text: 'Internet vạn vật (IoT)', isCorrect: true },
            { id: 'c', text: 'Dữ liệu lớn (Big Data)', isCorrect: true },
            {
              id: 'd',
              text: 'Động cơ hơi nước sử dụng nhiên liệu than đá',
              isCorrect: false,
            },
          ],
          explanation:
            'Cách mạng công nghiệp lần thứ tư tích hợp thế giới thực – số – sinh học dựa trên AI, IoT, Big Data, điện toán đám mây, in 3D và công nghệ gen. Động cơ hơi nước thuộc Cách mạng công nghiệp lần thứ nhất. (SGK Lịch sử 10 GDPT 2018, Bài 8).',
        },
        {
          type: 'ORDERING',
          difficulty: 'HARD',
          prompt:
            'Sắp xếp các sự kiện phát kiến địa lý và cách mạng công nghiệp sau theo trình tự thời gian từ sớm đến muộn:',
          items: [
            {
              id: 'watt',
              label: 'James Watt hoàn thiện động cơ hơi nước',
            },
            {
              id: 'dagama',
              label:
                'Vasco da Gama đi vòng qua châu Phi cập cảng Calicut (Ấn Độ)',
            },
            {
              id: 'wright',
              label:
                'Anh em nhà Wright thử nghiệm thành công máy bay có động cơ',
            },
            {
              id: 'dias',
              label:
                'Bartolomeu Dias vòng qua mũi cực nam châu Phi (Mũi Hảo Vọng)',
            },
          ],
          correctOrder: ['dias', 'dagama', 'watt', 'wright'],
          explanation:
            'Thứ tự đúng: Bartolomeu Dias tìm ra Mũi Hảo Vọng (1488) → Vasco da Gama tới cảng Calicut, Ấn Độ (20/5/1498) → James Watt hoàn thiện động cơ hơi nước (1784) → Anh em nhà Wright bay thành công (1903).',
        },
        {
          type: 'MATCHING',
          difficulty: 'MEDIUM',
          prompt:
            'Nối mỗi nhân vật lịch sử ở cột trái với đóng góp tiêu biểu ở cột phải:',
          leftItems: [
            { id: 'galileo', label: 'Galileo Galilei' },
            { id: 'benz', label: 'Karl Benz' },
            { id: 'dante', label: 'Dante Alighieri' },
            { id: 'columbus', label: 'Christopher Columbus' },
          ],
          rightItems: [
            {
              id: 'r-dante',
              label: 'Tác phẩm "Thần khúc", đặt nền móng văn học Ý hiện đại',
            },
            {
              id: 'r-columbus',
              label: 'Vượt Đại Tây Dương đặt chân đến châu Mỹ (1492)',
            },
            {
              id: 'r-galileo',
              label: 'Phương pháp thực nghiệm, bảo vệ thuyết Nhật tâm',
            },
            {
              id: 'r-benz',
              label: 'Chế tạo ô tô chạy bằng động cơ đốt trong (1886)',
            },
          ],
          correctPairs: [
            { leftId: 'galileo', rightId: 'r-galileo' },
            { leftId: 'benz', rightId: 'r-benz' },
            { leftId: 'dante', rightId: 'r-dante' },
            { leftId: 'columbus', rightId: 'r-columbus' },
          ],
          explanation:
            'Galileo Galilei (1564 – 1642) là "cha đẻ của khoa học hiện đại"; Karl Benz chế tạo ô tô năm 1886; Dante (1265 – 1321) viết "Thần khúc"; Columbus tìm ra châu Mỹ năm 1492.',
        },
        {
          type: 'FILL_IN_BLANK',
          difficulty: 'EASY',
          prompt:
            'Điền tên viết tắt của chiếc máy tính điện tử kỹ thuật số đa năng đầu tiên ra đời năm 1946 tại Mỹ: "____".',
          acceptedAnswers: [
            'ENIAC',
            'eniac',
            'máy tính ENIAC',
            'may tinh ENIAC',
          ],
          caseSensitive: false,
          explanation:
            'ENIAC ra đời năm 1946 tại Mỹ là chiếc máy tính điện tử đa năng đầu tiên trên thế giới, đặt nền móng cho ngành công nghiệp máy tính và Cách mạng công nghiệp lần thứ ba. (SGK Lịch sử 10 GDPT 2018, Bài 8).',
        },
        {
          type: 'FILL_IN_BLANK',
          difficulty: 'MEDIUM',
          prompt:
            'Điền tên cảng biển ở bờ Tây Nam Ấn Độ nơi Vasco da Gama đặt chân đến ngày 20/5/1498: "Cảng ____".',
          acceptedAnswers: [
            'Calicut',
            'calicut',
            'Ca-li-cút',
            'Ca-li-cut',
            'cảng Calicut',
            'cang Calicut',
            'Kozhikode',
          ],
          caseSensitive: false,
          explanation:
            'Khởi hành từ Lisbon ngày 8/7/1497, đoàn tàu của Vasco da Gama vòng qua Mũi Hảo Vọng và cập cảng Calicut (Ấn Độ) ngày 20/5/1498, mở ra tuyến đường biển trực tiếp châu Âu – phương Đông.',
        },
      ],
    },

    // =========================================================================
    // ĐỀ 3: HAI CUỘC CHIẾN TRANH THẾ GIỚI (1914 – 1945) (4E / 5M / 3H)
    // =========================================================================
    {
      title: 'Luyện tập: Hai cuộc Chiến tranh Thế giới (1914 – 1945)',
      description:
        'Hệ thống hóa nguyên nhân, diễn biến bước ngoặt, văn kiện quốc tế và hệ quả của Chiến tranh thế giới thứ nhất (1914–1918) và thứ hai (1939–1945).',
      passingScorePercent: 70,
      timeLimitMinutes: 15,
      topicSlugs: ['lich-su-the-gioi'],
      questions: [
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'EASY',
          prompt:
            'Sự kiện nào vào ngày 28/6/1914 trở thành duyên cớ trực tiếp châm ngòi cho Chiến tranh thế giới thứ nhất?',
          options: [
            {
              id: 'a',
              text: 'Vụ ám sát Thái tử Áo – Hùng Franz Ferdinand tại Sarajevo',
              isCorrect: true,
            },
            {
              id: 'b',
              text: 'Quân Đức tấn công Ba Lan',
              isCorrect: false,
            },
            {
              id: 'c',
              text: 'Nhật Bản tấn công Trân Châu Cảng',
              isCorrect: false,
            },
            {
              id: 'd',
              text: 'Liên quân Anh – Mỹ đổ bộ lên Normandy',
              isCorrect: false,
            },
          ],
          explanation:
            'Ngày 28/6/1914, Thái tử Áo – Hùng Franz Ferdinand bị ám sát tại Sarajevo (Bosnia), kích hoạt hệ thống liên minh quân sự tại châu Âu và bùng nổ Thế chiến I tháng 7–8/1914.',
        },
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'EASY',
          prompt:
            'Trận đánh khốc liệt kéo dài từ ngày 23/8/1942 đến 2/2/1943 được xem là bước ngoặt lớn nhất trên Mặt trận Xô – Đức trong Thế chiến thứ hai là trận nào?',
          options: [
            { id: 'a', text: 'Trận sông Somme', isCorrect: false },
            { id: 'b', text: 'Trận Verdun', isCorrect: false },
            { id: 'c', text: 'Trận Stalingrad', isCorrect: true },
            { id: 'd', text: 'Trận Midway', isCorrect: false },
          ],
          explanation:
            'Hồng quân Liên Xô mở cuộc phản công lớn tại Stalingrad ngày 19/11/1942 và kết thúc thắng lợi ngày 2/2/1943, buộc phát xít Đức chuyển từ tiến công sang phòng ngự trên Mặt trận phía Đông.',
        },
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'MEDIUM',
          prompt:
            'Văn kiện lịch sử được đại diện 26 quốc gia chống phát xít ký kết ngày 1/1/1942 tại Washington (Mỹ) có tên gọi là gì?',
          options: [
            { id: 'a', text: 'Hòa ước Versailles', isCorrect: false },
            { id: 'b', text: 'Tuyên bố Liên hợp quốc', isCorrect: true },
            { id: 'c', text: 'Hiến chương Đại Tây Dương', isCorrect: false },
            { id: 'd', text: 'Hiệp ước Vácsava', isCorrect: false },
          ],
          explanation:
            'Ngày 1/1/1942, 26 nước thuộc phe Đồng minh ký Tuyên bố Liên hợp quốc tại Washington, cam kết phối hợp toàn lực tiêu diệt chủ nghĩa phát xít và đặt nền móng cho tổ chức Liên Hợp Quốc sau này.',
        },
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'HARD',
          prompt:
            'Chiến dịch đổ bộ ngày 6/6/1944 (Ngày D) của liên quân Anh – Mỹ nhằm mở Mặt trận thứ hai ở Tây Âu diễn ra tại vùng bờ biển nào?',
          options: [
            { id: 'a', text: 'Sicily (Ý)', isCorrect: false },
            { id: 'b', text: 'El Alamein (Ai Cập)', isCorrect: false },
            { id: 'c', text: 'Normandy (miền Bắc nước Pháp)', isCorrect: true },
            { id: 'd', text: 'Okinawa (Nhật Bản)', isCorrect: false },
          ],
          explanation:
            'Ngày 6/6/1944, liên quân Anh – Mỹ thực hiện chiến dịch Overlord đổ bộ lên Normandy (miền Bắc nước Pháp), mở Mặt trận thứ hai ở Tây Âu, buộc phát xít Đức phải đối phó trên cả hai mặt trận Đông và Tây.',
        },
        {
          type: 'TRUE_FALSE',
          difficulty: 'EASY',
          prompt:
            'Ngày 11/11/1918, Đức ký hiệp định đình chiến, chấm dứt Chiến tranh thế giới thứ nhất với sự thất bại của phe Liên minh Trung tâm.',
          correctAnswer: true,
          explanation:
            'Đúng. Hiệp định đình chiến ngày 11/11/1918 đánh dấu sự đầu hàng của Đức và kết thúc Chiến tranh thế giới thứ nhất với thắng lợi thuộc về phe Hiệp ước.',
        },
        {
          type: 'TRUE_FALSE',
          difficulty: 'MEDIUM',
          prompt:
            'Hiến chương Đại Tây Dương (ký ngày 14/8/1941) là thỏa thuận hợp tác chống phát xít giữa Tổng thống Mỹ F. D. Roosevelt và nhà lãnh đạo Liên Xô J. Stalin.',
          correctAnswer: false,
          explanation:
            'Sai. Hiến chương Đại Tây Dương (14/8/1941) được ký trên chiến hạm tại vịnh Placentia (Newfoundland) giữa Tổng thống Mỹ F. D. Roosevelt và Thủ tướng Anh W. Churchill.',
        },
        {
          type: 'MULTIPLE_CHOICE',
          difficulty: 'MEDIUM',
          prompt:
            'Chọn những quốc gia thuộc phe Liên minh Trung tâm (Central Powers) trong Chiến tranh thế giới thứ nhất (1914 – 1918):',
          options: [
            { id: 'a', text: 'Đức', isCorrect: true },
            { id: 'b', text: 'Áo – Hùng', isCorrect: true },
            { id: 'c', text: 'Đế quốc Ottoman', isCorrect: true },
            { id: 'd', text: 'Anh', isCorrect: false },
          ],
          explanation:
            'Phe Liên minh Trung tâm gồm Đức, Áo – Hùng, Đế quốc Ottoman và Bulgaria. Anh là một trong các cường quốc trụ cột của phe Hiệp ước (cùng Pháp, Nga; sau có Ý, Mỹ...).',
        },
        {
          type: 'MULTIPLE_CHOICE',
          difficulty: 'HARD',
          prompt:
            'Chọn những trận đánh tạo bước ngoặt chiến lược đảo ngược cục diện cho phe Đồng minh trên các mặt trận của Thế chiến thứ hai giai đoạn 1942 – 1943:',
          options: [
            {
              id: 'a',
              text: 'Trận hải chiến Midway (Thái Bình Dương, 6/1942)',
              isCorrect: true,
            },
            {
              id: 'b',
              text: 'Trận El Alamein lần thứ hai (Bắc Phi, 10–11/1942)',
              isCorrect: true,
            },
            {
              id: 'c',
              text: 'Trận đấu tăng Kursk (Mặt trận Xô – Đức, 7–8/1943)',
              isCorrect: true,
            },
            {
              id: 'd',
              text: 'Trận sông Somme (Mặt trận phía Tây, 1916)',
              isCorrect: false,
            },
          ],
          explanation:
            'Midway (4–7/6/1942), El Alamein lần hai (23/10 – 4/11/1942) và Kursk (5/7 – 23/8/1943) đều là bước ngoặt then chốt của Thế chiến II. Trận sông Somme diễn ra năm 1916 trong Thế chiến I.',
        },
        {
          type: 'ORDERING',
          difficulty: 'HARD',
          prompt:
            'Sắp xếp 4 sự kiện của hai cuộc Chiến tranh thế giới sau theo đúng trình tự thời gian từ sớm đến muộn:',
          items: [
            {
              id: 'versailles',
              label: 'Ký kết Hòa ước Versailles với nước Đức',
            },
            {
              id: 'potsdam',
              label:
                'Hội nghị Potsdam bàn về nước Đức và tối hậu thư với Nhật Bản',
            },
            {
              id: 'verdun-somme',
              label: 'Chiến sự tiêu hao khốc liệt tại Verdun và sông Somme',
            },
            {
              id: 'midway',
              label:
                'Trận hải chiến Midway giữa Mỹ và Nhật tại Thái Bình Dương',
            },
          ],
          correctOrder: ['verdun-somme', 'versailles', 'midway', 'potsdam'],
          explanation:
            'Thứ tự đúng: Verdun và Somme (1916) → Hòa ước Versailles (28/6/1919) → Trận Midway (4–7/6/1942) → Hội nghị Potsdam (17/7 – 2/8/1945).',
        },
        {
          type: 'MATCHING',
          difficulty: 'MEDIUM',
          prompt:
            'Nối mỗi sự kiện/văn kiện của giai đoạn 1914 – 1945 với mốc thời gian chính xác:',
          leftItems: [
            {
              id: 'sarajevo',
              label: 'Vụ ám sát Thái tử Áo – Hùng tại Sarajevo',
            },
            { id: 'versailles', label: 'Ký kết Hòa ước Versailles' },
            { id: 'un-decl', label: 'Tuyên bố Liên hợp quốc của 26 nước' },
            { id: 'normandy', label: 'Đổ bộ Normandy mở Mặt trận thứ hai' },
          ],
          rightItems: [
            { id: 'd-1944', label: '6/6/1944' },
            { id: 'd-1914', label: '28/6/1914' },
            { id: 'd-1942', label: '1/1/1942' },
            { id: 'd-1919', label: '28/6/1919' },
          ],
          correctPairs: [
            { leftId: 'sarajevo', rightId: 'd-1914' },
            { leftId: 'versailles', rightId: 'd-1919' },
            { leftId: 'un-decl', rightId: 'd-1942' },
            { leftId: 'normandy', rightId: 'd-1944' },
          ],
          explanation:
            'Đúng 5 năm sau vụ ám sát Sarajevo (28/6/1914), Hòa ước Versailles được ký kết ngày 28/6/1919. Trong Thế chiến II, Tuyên bố Liên hợp quốc ký ngày 1/1/1942 và đổ bộ Normandy mở màn ngày 6/6/1944.',
        },
        {
          type: 'FILL_IN_BLANK',
          difficulty: 'EASY',
          prompt:
            'Điền tên hòa ước ký ngày 28/6/1919 tại Pháp áp đặt các điều khoản trừng phạt nặng nề đối với nước Đức sau Thế chiến thứ nhất: "Hòa ước ____".',
          acceptedAnswers: [
            'Versailles',
            'versailles',
            'Hòa ước Versailles',
            'Hoa uoc Versailles',
            'Véc-xai',
            'Vec-xai',
            'Hòa ước Véc-xai',
            'Hoa uoc Vec-xai',
          ],
          caseSensitive: false,
          explanation:
            'Hòa ước Versailles (28/6/1919) buộc Đức gánh trách nhiệm chiến tranh, cắt giảm quân đội, mất thuộc địa và bồi thường chiến phí nặng nề, gián tiếp gieo mầm cho bất ổn châu Âu thập niên 1930.',
        },
        {
          type: 'FILL_IN_BLANK',
          difficulty: 'MEDIUM',
          prompt:
            'Điền tên thành phố ở Liên Xô gắn liền với trận đánh bước ngoặt kết thúc vào ngày 2/2/1943 trên Mặt trận Xô – Đức: "____".',
          acceptedAnswers: [
            'Stalingrad',
            'stalingrad',
            'trận Stalingrad',
            'tran Stalingrad',
            'Xta-lin-grát',
            'Xta-lin-grat',
          ],
          caseSensitive: false,
          explanation:
            'Trận Stalingrad (23/8/1942 – 2/2/1943) đánh dấu thất bại chiến lược của Đức Quốc xã, mở ra giai đoạn phản công tổng lực của Hồng quân Liên Xô tới tận Berlin.',
        },
      ],
    },

    // =========================================================================
    // ĐỀ 4: IANTA, CHIẾN TRANH LẠNH, LHQ & ASEAN (4E / 5M / 3H)
    // =========================================================================
    {
      title:
        'Luyện tập: Trật tự Hai cực Ianta, Chiến tranh Lạnh, Liên Hợp Quốc & ASEAN (1945 – nay)',
      description:
        'Bao quát kiến thức SGK Lịch sử 12 GDPT 2018 về Hội nghị Ianta, sự hình thành – chấm dứt Chiến tranh Lạnh, Liên Hợp Quốc và tiến trình phát triển của ASEAN đến năm 2025.',
      passingScorePercent: 70,
      timeLimitMinutes: 15,
      topicSlugs: ['lich-su-the-gioi'],
      questions: [
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'EASY',
          prompt:
            'Hiến chương Liên Hợp Quốc chính thức có hiệu lực và đánh dấu ngày thành lập của tổ chức này vào ngày nào?',
          options: [
            { id: 'a', text: '26/6/1945', isCorrect: false },
            { id: 'b', text: '24/10/1945', isCorrect: true },
            { id: 'c', text: '10/12/1948', isCorrect: false },
            { id: 'd', text: '8/8/1967', isCorrect: false },
          ],
          explanation:
            'Hiến chương Liên Hợp Quốc được ký ngày 26/6/1945 tại Hội nghị San Francisco và chính thức có hiệu lực ngày 24/10/1945 — ngày được chọn làm Ngày Liên Hợp Quốc. (SGK Lịch sử 12 GDPT 2018).',
        },
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'MEDIUM',
          prompt:
            'Sự kiện nào vào tháng 3/1947 được xem là dấu mốc khởi đầu chính thức của thời kỳ Chiến tranh Lạnh?',
          options: [
            { id: 'a', text: 'Thành lập tổ chức NATO', isCorrect: false },
            {
              id: 'b',
              text: 'Thông điệp về Học thuyết Truman của Mỹ',
              isCorrect: true,
            },
            {
              id: 'c',
              text: 'Thành lập Hội đồng Tương trợ Kinh tế (SEV)',
              isCorrect: false,
            },
            { id: 'd', text: 'Ký kết Hiệp ước Vácsava', isCorrect: false },
          ],
          explanation:
            'Ngày 12/3/1947, Tổng thống Mỹ Harry Truman đọc thông điệp trước Quốc hội Mỹ (Học thuyết Truman), công khai chủ trương ngăn chặn ảnh hưởng của Liên Xô và chủ nghĩa xã hội, mở đầu Chiến tranh Lạnh. (SGK Lịch sử 12 GDPT 2018).',
        },
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'MEDIUM',
          prompt:
            'Văn kiện nào được ký kết tại Hội nghị Cấp cao ASEAN lần thứ nhất (tháng 2/1976) đặt nền tảng nguyên tắc tôn trọng chủ quyền, không can thiệp công việc nội bộ giữa các nước Đông Nam Á?',
          options: [
            { id: 'a', text: 'Hiệp ước Bali (TAC)', isCorrect: true },
            { id: 'b', text: 'Hiến chương Liên Hợp Quốc', isCorrect: false },
            { id: 'c', text: 'Hòa ước Versailles', isCorrect: false },
            { id: 'd', text: 'Hiệp ước Vácsava', isCorrect: false },
          ],
          explanation:
            'Hiệp ước Thân thiện và Hợp tác ở Đông Nam Á (Hiệp ước Bali, 2/1976) xác lập nguyên tắc giải quyết tranh chấp bằng biện pháp hòa bình và không can thiệp nội bộ. Việt Nam tham gia hiệp ước này năm 1992. (SGK Lịch sử 12 GDPT 2018).',
        },
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'HARD',
          prompt:
            'Quốc gia nào đã chính thức gia nhập và trở thành thành viên thứ 11 của ASEAN tại Hội nghị Cấp cao ASEAN lần thứ 47 (ngày 26/10/2025) tổ chức ở Kuala Lumpur?',
          options: [
            { id: 'a', text: 'Brunei', isCorrect: false },
            { id: 'b', text: 'Campuchia', isCorrect: false },
            { id: 'c', text: 'Timor-Leste', isCorrect: true },
            { id: 'd', text: 'Papua New Guinea', isCorrect: false },
          ],
          explanation:
            'Ngày 26/10/2025, tại Hội nghị Cấp cao ASEAN lần thứ 47 ở Kuala Lumpur (Malaysia), Timor-Leste chính thức trở thành thành viên thứ 11 của ASEAN, hoàn tất mở rộng toàn bộ 11 quốc gia Đông Nam Á.',
        },
        {
          type: 'TRUE_FALSE',
          difficulty: 'EASY',
          prompt:
            'Tuyên ngôn Quốc tế Nhân quyền (UDHR) được Đại hội đồng Liên Hợp Quốc thông qua ngày 10/12/1948 tại Paris (Pháp).',
          correctAnswer: true,
          explanation:
            'Đúng. Ngày 10/12/1948, Đại hội đồng Liên Hợp Quốc thông qua Tuyên ngôn Quốc tế Nhân quyền tại Paris, lần đầu thiết lập chuẩn mực chung toàn cầu về quyền con người.',
        },
        {
          type: 'TRUE_FALSE',
          difficulty: 'MEDIUM',
          prompt:
            'Hội nghị thượng đỉnh Malta tháng 12/1989 giữa Mỹ và Liên Xô đã tuyên bố giải thể hoàn toàn Liên bang Xô viết.',
          correctAnswer: false,
          explanation:
            'Sai. Tại Hội nghị Malta (12/1989), Tổng thống Mỹ George H. W. Bush và Tổng Bí thư Liên Xô Mikhail Gorbachev tuyên bố chấm dứt Chiến tranh Lạnh. Liên bang Xô viết tan rã vào tháng 12/1991, kéo theo sự sụp đổ hoàn toàn của Trật tự hai cực Ianta. (SGK Lịch sử 12 GDPT 2018).',
        },
        {
          type: 'MULTIPLE_CHOICE',
          difficulty: 'MEDIUM',
          prompt:
            'Chọn ba cường quốc có nguyên thủ trực tiếp tham dự Hội nghị Ianta (4/2 – 11/2/1945):',
          options: [
            {
              id: 'a',
              text: 'Mỹ (Tổng thống F. D. Roosevelt)',
              isCorrect: true,
            },
            { id: 'b', text: 'Anh (Thủ tướng W. Churchill)', isCorrect: true },
            {
              id: 'c',
              text: 'Liên Xô (nhà lãnh đạo J. Stalin)',
              isCorrect: true,
            },
            {
              id: 'd',
              text: 'Pháp (Tướng Charles de Gaulle)',
              isCorrect: false,
            },
          ],
          explanation:
            'Hội nghị Ianta (2/1945) chỉ gồm nguyên thủ ba cường quốc trụ cột phe Đồng minh là Mỹ, Anh và Liên Xô, định hình khuôn khổ Trật tự thế giới hai cực Ianta sau Thế chiến II. (SGK Lịch sử 12 GDPT 2018).',
        },
        {
          type: 'MULTIPLE_CHOICE',
          difficulty: 'HARD',
          prompt:
            'Chọn ba trụ cột chính thức cấu thành Cộng đồng ASEAN được thành lập ngày 31/12/2015:',
          options: [
            {
              id: 'a',
              text: 'Cộng đồng Chính trị – An ninh (APSC)',
              isCorrect: true,
            },
            { id: 'b', text: 'Cộng đồng Kinh tế (AEC)', isCorrect: true },
            {
              id: 'c',
              text: 'Cộng đồng Văn hóa – Xã hội (ASCC)',
              isCorrect: true,
            },
            {
              id: 'd',
              text: 'Liên minh Phòng thủ Quân sự Đông Nam Á (SEATO)',
              isCorrect: false,
            },
          ],
          explanation:
            'Cộng đồng ASEAN (31/12/2015) dựa trên 3 trụ cột: APSC, AEC và ASCC trên nền tảng Hiến chương ASEAN (ký năm 2007, có hiệu lực 15/12/2008). ASEAN không phải liên minh quân sự.',
        },
        {
          type: 'ORDERING',
          difficulty: 'HARD',
          prompt:
            'Sắp xếp 4 sự kiện trong thời kỳ Chiến tranh Lạnh sau theo đúng trình tự thời gian từ sớm đến muộn:',
          items: [
            {
              id: 'cuba-crisis',
              label:
                'Khủng hoảng tên lửa Cuba đẩy thế giới tới bờ vực hạt nhân',
            },
            {
              id: 'warsaw-pact',
              label: 'Thành lập Tổ chức Hiệp ước Vácsava',
            },
            {
              id: 'ussr-collapse',
              label: 'Liên Xô tan rã, Trật tự hai cực Ianta sụp đổ hoàn toàn',
            },
            {
              id: 'sev-nato',
              label: 'Thành lập Hội đồng Tương trợ Kinh tế (SEV) và khối NATO',
            },
          ],
          correctOrder: [
            'sev-nato',
            'warsaw-pact',
            'cuba-crisis',
            'ussr-collapse',
          ],
          explanation:
            'Thứ tự đúng: SEV (1/1949) & NATO (4/4/1949) → Hiệp ước Vácsava (14/5/1955) → Khủng hoảng tên lửa Cuba (10/1962) → Liên Xô tan rã (12/1991). (SGK Lịch sử 12 GDPT 2018).',
        },
        {
          type: 'MATCHING',
          difficulty: 'MEDIUM',
          prompt:
            'Nối mỗi sự kiện của Liên Hợp Quốc và ASEAN với đúng mốc ngày/tháng/năm:',
          leftItems: [
            {
              id: 'un-charter',
              label: 'Ký Hiến chương Liên Hợp Quốc tại San Francisco',
            },
            { id: 'asean-found', label: 'Thành lập tổ chức ASEAN' },
            {
              id: 'vn-asean',
              label: 'Việt Nam gia nhập ASEAN (thành viên thứ 7)',
            },
            {
              id: 'asean-comm',
              label: 'Cộng đồng ASEAN chính thức được thành lập',
            },
          ],
          rightItems: [
            { id: 't-1995', label: '28/7/1995' },
            { id: 't-1945', label: '26/6/1945' },
            { id: 't-2015', label: '31/12/2015' },
            { id: 't-1967', label: '8/8/1967' },
          ],
          correctPairs: [
            { leftId: 'un-charter', rightId: 't-1945' },
            { leftId: 'asean-found', rightId: 't-1967' },
            { leftId: 'vn-asean', rightId: 't-1995' },
            { leftId: 'asean-comm', rightId: 't-2015' },
          ],
          explanation:
            'Hiến chương LHQ ký ngày 26/6/1945; ASEAN thành lập tại Bangkok ngày 8/8/1967; Việt Nam gia nhập ASEAN ngày 28/7/1995 tại Brunei; Cộng đồng ASEAN ra đời ngày 31/12/2015.',
        },
        {
          type: 'FILL_IN_BLANK',
          difficulty: 'EASY',
          prompt:
            'Điền tên viết tắt của liên minh quân sự phương Tây do Mỹ đứng đầu thành lập ngày 4/4/1949: "____".',
          acceptedAnswers: [
            'NATO',
            'nato',
            'Khối NATO',
            'Khoi NATO',
            'Tổ chức Hiệp ước Bắc Đại Tây Dương',
            'To chuc Hiep uoc Bac Dai Tay Duong',
          ],
          caseSensitive: false,
          explanation:
            'Tổ chức Hiệp ước Bắc Đại Tây Dương (NATO) ra đời ngày 4/4/1949 là liên minh quân sự lớn nhất của phương Tây nhằm đối trọng với Liên Xô và phe xã hội chủ nghĩa trong Chiến tranh Lạnh.',
        },
        {
          type: 'FILL_IN_BLANK',
          difficulty: 'EASY',
          prompt:
            'Điền tên hòn đảo ở Địa Trung Hải nơi diễn ra cuộc gặp thượng đỉnh Xô – Mỹ tháng 12/1989 tuyên bố chấm dứt Chiến tranh Lạnh: "Đảo ____".',
          acceptedAnswers: [
            'Malta',
            'malta',
            'đảo Malta',
            'dao Malta',
            'Man-ta',
          ],
          caseSensitive: false,
          explanation:
            'Tháng 12/1989, tại đảo Malta, lãnh đạo hai siêu cường Mỹ – Liên Xô chính thức tuyên bố chấm dứt hơn 4 thập kỷ đối đầu Chiến tranh Lạnh. (SGK Lịch sử 12 GDPT 2018).',
        },
      ],
    },

    // =========================================================================
    // ĐỀ 5: LỊCH SỬ ĐỊA PHƯƠNG, DI SẢN & DANH NHÂN BA MIỀN VN (4E / 5M / 3H)
    // =========================================================================
    {
      title:
        'Luyện tập: Lịch sử Địa phương, Di sản & Danh nhân Ba miền Việt Nam',
      description:
        'Khám phá chiều sâu lịch sử vùng miền (Phú Thọ, Điện Biên, Hà Nội, Huế, Quảng Nam, Nam Bộ), hệ thống di sản UNESCO (cập nhật 2025) và các danh nhân văn hóa Việt Nam.',
      passingScorePercent: 70,
      timeLimitMinutes: 15,
      topicSlugs: ['lich-su-dia-phuong', 'lich-su-viet-nam'],
      questions: [
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'EASY',
          prompt:
            'Nền văn hóa khảo cổ thời đại Kim khí nổi tiếng trên vùng đất trung du Phú Thọ (với di chỉ Gò Bông), mở đường cho sự hình thành Nhà nước Văn Lang là nền văn hóa nào?',
          options: [
            { id: 'a', text: 'Văn hóa Óc Eo', isCorrect: false },
            { id: 'b', text: 'Văn hóa Phùng Nguyên', isCorrect: true },
            { id: 'c', text: 'Văn hóa Sa Huỳnh', isCorrect: false },
            { id: 'd', text: 'Văn hóa Sơn Vi', isCorrect: false },
          ],
          explanation:
            'Văn hóa Phùng Nguyên (khoảng 2000 – 1500 TCN) trên đất Phú Thọ đánh dấu bước chuyển sang thời đại Kim khí với đồ gốm hoa văn tinh xảo và dấu tích luyện đồng sớm, tiền đề dựng nước Văn Lang. (SGK Lịch sử 10 GDPT 2018).',
        },
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'MEDIUM',
          prompt:
            'Di sản nào của Việt Nam được UNESCO ghi danh năm 2014 và là Di sản thế giới hỗn hợp (cả văn hóa và thiên nhiên) đầu tiên của nước ta?',
          options: [
            { id: 'a', text: 'Quần thể di tích Cố đô Huế', isCorrect: false },
            { id: 'b', text: 'Phố cổ Hội An', isCorrect: false },
            { id: 'c', text: 'Quần thể danh thắng Tràng An', isCorrect: true },
            { id: 'd', text: 'Thành nhà Hồ', isCorrect: false },
          ],
          explanation:
            'Quần thể danh thắng Tràng An (Ninh Bình) được UNESCO công nhận là Di sản thế giới hỗn hợp vào năm 2014, ghi nhận giá trị nổi bật toàn cầu cả về địa chất – cảnh quan lẫn dấu tích cư trú cổ.',
        },
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'MEDIUM',
          prompt:
            'Tại Kỳ họp lần thứ 47 của Ủy ban Di sản Thế giới ở Paris ngày 12/7/2025, quần thể di tích nào của Việt Nam chính thức được UNESCO công nhận là Di sản Văn hóa Thế giới?',
          options: [
            { id: 'a', text: 'Thánh địa Mỹ Sơn', isCorrect: false },
            {
              id: 'b',
              text: 'Yên Tử – Vĩnh Nghiêm – Côn Sơn, Kiếp Bạc',
              isCorrect: true,
            },
            {
              id: 'c',
              text: 'Khu trung tâm Hoàng thành Thăng Long',
              isCorrect: false,
            },
            {
              id: 'd',
              text: 'Vịnh Hạ Long – Quần đảo Cát Bà',
              isCorrect: false,
            },
          ],
          explanation:
            'Ngày 12/7/2025, Ủy ban Di sản Thế giới (UNESCO) chính thức ghi danh quần thể di tích và danh thắng Yên Tử – Vĩnh Nghiêm – Côn Sơn, Kiếp Bạc là Di sản Văn hóa Thế giới của Việt Nam.',
        },
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'HARD',
          prompt:
            'Vị đại danh y Việt Nam (1724 – 1791) nào được UNESCO thông qua nghị quyết vinh danh vào năm 2023 nhân kỷ niệm 300 năm ngày sinh?',
          options: [
            { id: 'a', text: 'Chu Văn An', isCorrect: false },
            { id: 'b', text: 'Nguyễn Du', isCorrect: false },
            {
              id: 'c',
              text: 'Hải Thượng Lãn Ông Lê Hữu Trác',
              isCorrect: true,
            },
            { id: 'd', text: 'Nguyễn Đình Chiểu', isCorrect: false },
          ],
          explanation:
            'Tại Kỳ họp lần thứ 42 Đại hội đồng UNESCO (11/2023), UNESCO thông qua nghị quyết vinh danh và cùng kỷ niệm 300 năm ngày sinh đại danh y Hải Thượng Lãn Ông Lê Hữu Trác (1724 – 1791).',
        },
        {
          type: 'TRUE_FALSE',
          difficulty: 'EASY',
          prompt:
            'Năm 1754, nghĩa quân Hoàng Công Chất đã giải phóng lòng chảo Mường Thanh và đắp thành Bản Phủ để bảo vệ biên cương Tây Bắc (Điện Biên).',
          correctAnswer: true,
          explanation:
            'Đúng. Nghĩa quân Hoàng Công Chất đánh đuổi giặc Phẻ, giải phóng Mường Thanh năm 1754 và xây dựng thành Bản Phủ làm căn cứ giữ yên vùng biên viễn Điện Biên.',
        },
        {
          type: 'TRUE_FALSE',
          difficulty: 'MEDIUM',
          prompt:
            'Quần thể di tích Cố đô Huế được UNESCO công nhận là Di sản Văn hóa Thế giới muộn hơn Phố cổ Hội An và Thánh địa Mỹ Sơn.',
          correctAnswer: false,
          explanation:
            'Sai. Quần thể di tích Cố đô Huế được UNESCO công nhận năm 1993 — là di sản thế giới đầu tiên của Việt Nam. Phố cổ Hội An và Thánh địa Mỹ Sơn cùng được công nhận vào năm 1999.',
        },
        {
          type: 'MULTIPLE_CHOICE',
          difficulty: 'MEDIUM',
          prompt:
            'Chọn các loại hình di sản văn hóa phi vật thể của Việt Nam được UNESCO ghi danh trong cùng năm 2009:',
          options: [
            { id: 'a', text: 'Dân ca Quan họ Bắc Ninh', isCorrect: true },
            { id: 'b', text: 'Ca trù', isCorrect: true },
            { id: 'c', text: 'Nhã nhạc cung đình Huế', isCorrect: false },
            { id: 'd', text: 'Đờn ca tài tử Nam Bộ', isCorrect: false },
          ],
          explanation:
            'Năm 2009, UNESCO ghi danh Dân ca Quan họ Bắc Ninh (di sản đại diện) và Ca trù (danh sách cần bảo vệ khẩn cấp). Nhã nhạc cung đình Huế được ghi danh năm 2003, Đờn ca tài tử Nam Bộ năm 2013.',
        },
        {
          type: 'MULTIPLE_CHOICE',
          difficulty: 'HARD',
          prompt:
            'Chọn tất cả những danh nhân Việt Nam được UNESCO thông qua nghị quyết vinh danh trong giai đoạn từ năm 2021 đến năm 2025:',
          options: [
            {
              id: 'a',
              text: 'Nguyễn Đình Chiểu (nghị quyết năm 2021)',
              isCorrect: true,
            },
            {
              id: 'b',
              text: 'Hải Thượng Lãn Ông Lê Hữu Trác (nghị quyết năm 2023)',
              isCorrect: true,
            },
            {
              id: 'c',
              text: 'Nhà bác học Lê Quý Đôn (nghị quyết năm 2025)',
              isCorrect: true,
            },
            {
              id: 'd',
              text: 'Nguyễn Trãi (nghị quyết năm 1980)',
              isCorrect: false,
            },
          ],
          explanation:
            'Giai đoạn 2021–2025, UNESCO vinh danh Nguyễn Đình Chiểu và Hồ Xuân Hương (2021), Lê Hữu Trác (2023), Lê Quý Đôn (31/10/2025). Nguyễn Trãi được vinh danh sớm nhất vào năm 1980.',
        },
        {
          type: 'ORDERING',
          difficulty: 'HARD',
          prompt:
            'Sắp xếp 4 di sản thế giới tại Việt Nam sau theo thứ tự năm được UNESCO công nhận lần đầu từ sớm đến muộn:',
          items: [
            {
              id: 'ho-citadel',
              label: 'Thành nhà Hồ (Thanh Hóa)',
            },
            {
              id: 'halong',
              label: 'Vịnh Hạ Long (Quảng Ninh)',
            },
            {
              id: 'hue',
              label: 'Quần thể di tích Cố đô Huế',
            },
            {
              id: 'thang-long',
              label: 'Khu trung tâm Hoàng thành Thăng Long – Hà Nội',
            },
          ],
          correctOrder: ['hue', 'halong', 'thang-long', 'ho-citadel'],
          explanation:
            'Thứ tự đúng: Cố đô Huế (1993) → Vịnh Hạ Long (1994, mở rộng thêm Cát Bà năm 2023) → Hoàng thành Thăng Long (2010) → Thành nhà Hồ (2011).',
        },
        {
          type: 'MATCHING',
          difficulty: 'MEDIUM',
          prompt:
            'Nối mỗi di sản văn hóa phi vật thể ba miền của Việt Nam với đúng năm được UNESCO ghi danh:',
          leftItems: [
            { id: 'nha-nhac', label: 'Nhã nhạc cung đình Huế' },
            {
              id: 'cong-chieng',
              label: 'Không gian văn hóa Cồng chiêng Tây Nguyên',
            },
            {
              id: 'hung-vuong',
              label: 'Tín ngưỡng thờ cúng Hùng Vương ở Phú Thọ',
            },
            { id: 'don-ca', label: 'Đờn ca tài tử Nam Bộ' },
          ],
          rightItems: [
            { id: 'y-2013', label: '2013' },
            { id: 'y-2003', label: '2003' },
            { id: 'y-2012', label: '2012' },
            { id: 'y-2005', label: '2005' },
          ],
          correctPairs: [
            { leftId: 'nha-nhac', rightId: 'y-2003' },
            { leftId: 'cong-chieng', rightId: 'y-2005' },
            { leftId: 'hung-vuong', rightId: 'y-2012' },
            { leftId: 'don-ca', rightId: 'y-2013' },
          ],
          explanation:
            'Các mốc UNESCO ghi danh di sản phi vật thể tiêu biểu ba miền: Nhã nhạc cung đình Huế (2003), Cồng chiêng Tây Nguyên (2005), Tín ngưỡng thờ cúng Hùng Vương (6/12/2012), Đờn ca tài tử Nam Bộ (2013).',
        },
        {
          type: 'FILL_IN_BLANK',
          difficulty: 'EASY',
          prompt:
            'Điền tên vị danh nhân Việt Nam đầu tiên được UNESCO vinh danh năm 1980 nhân kỷ niệm 600 năm ngày sinh (1380 – 1442): "____".',
          acceptedAnswers: ['Nguyễn Trãi', 'Nguyen Trai', 'Ức Trai', 'Uc Trai'],
          caseSensitive: false,
          explanation:
            'Năm 1980, UNESCO ra nghị quyết vinh danh Nguyễn Trãi (1380 – 1442) — anh hùng dân tộc, nhà văn hóa kiệt xuất — là danh nhân Việt Nam đầu tiên được thế giới tôn vinh.',
        },
        {
          type: 'FILL_IN_BLANK',
          difficulty: 'EASY',
          prompt:
            'Điền tên loại hình dân ca gắn liền với tỉnh Phú Thọ được UNESCO đưa ra khỏi danh sách bảo vệ khẩn cấp vào năm 2017: "____".',
          acceptedAnswers: [
            'Hát Xoan',
            'Hat Xoan',
            'Hát Xoan Phú Thọ',
            'Hat Xoan Phu Tho',
          ],
          caseSensitive: false,
          explanation:
            'Ngày 8/12/2017, UNESCO đưa Hát Xoan Phú Thọ ra khỏi Danh sách bảo vệ khẩn cấp để ghi danh vào Danh sách di sản văn hóa phi vật thể đại diện của nhân loại.',
        },
      ],
    },

    // =========================================================================
    // ĐỀ 6: TỔNG ÔN VIỆT NAM & THẾ GIỚI — VẬN DỤNG CAO (2E / 4M / 6H)
    // =========================================================================
    {
      title: 'Đề Tổng ôn Lịch sử Việt Nam & Thế giới — Phân hóa Vận dụng cao',
      description:
        'Đề tổng hợp liên hệ giữa tiến trình lịch sử Việt Nam và bối cảnh quốc tế (1945 – 2025), tập trung rèn luyện tư duy phân tích, so sánh và vận dụng cao theo định hướng đề thi GDPT 2018.',
      passingScorePercent: 75,
      timeLimitMinutes: 20,
      topicSlugs: ['lich-su-viet-nam', 'lich-su-the-gioi'],
      questions: [
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'EASY',
          prompt:
            'Ngày 20/9/1977, nước Cộng hòa Xã hội Chủ nghĩa Việt Nam chính thức trở thành thành viên thứ 149 của tổ chức quốc tế nào?',
          options: [
            { id: 'a', text: 'Liên Hợp Quốc (UN)', isCorrect: true },
            {
              id: 'b',
              text: 'Hiệp hội các quốc gia Đông Nam Á (ASEAN)',
              isCorrect: false,
            },
            {
              id: 'c',
              text: 'Tổ chức Thương mại Thế giới (WTO)',
              isCorrect: false,
            },
            {
              id: 'd',
              text: 'Hội đồng Tương trợ Kinh tế (SEV)',
              isCorrect: false,
            },
          ],
          explanation:
            'Ngày 20/9/1977, Việt Nam gia nhập Liên Hợp Quốc với tư cách thành viên thứ 149, khẳng định vị thế pháp lý quốc tế của nước Việt Nam thống nhất và mở ra kênh hợp tác đa phương rộng lớn. (SGK Lịch sử 12 GDPT 2018).',
        },
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'MEDIUM',
          prompt:
            'Cặp sự kiện đối ngoại diễn ra liên tiếp trong tháng 7/1995 đánh dấu bước ngoặt phá vỡ thế bao vây cấm vận và hội nhập khu vực của Việt Nam là gì?',
          options: [
            {
              id: 'a',
              text: 'Gia nhập Liên Hợp Quốc và ký Hiệp ước Bali',
              isCorrect: false,
            },
            {
              id: 'b',
              text: 'Bình thường hóa quan hệ Việt – Mỹ (11/7) và gia nhập ASEAN (28/7)',
              isCorrect: true,
            },
            {
              id: 'c',
              text: 'Gia nhập WTO và ký Hiến chương ASEAN',
              isCorrect: false,
            },
            {
              id: 'd',
              text: 'Thành lập Cộng đồng ASEAN và bình thường hóa quan hệ với Pháp',
              isCorrect: false,
            },
          ],
          explanation:
            'Tháng 7/1995, Việt Nam liên tiếp bình thường hóa quan hệ ngoại giao với Hoa Kỳ (11/7/1995) và gia nhập ASEAN (28/7/1995), mở ra giai đoạn hội nhập sâu rộng vào khu vực và thế giới. (SGK Lịch sử 12 GDPT 2018).',
        },
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'HARD',
          prompt:
            'Các quyết định phân chia phạm vi giải giáp quân Nhật tại Hội nghị Ianta (2/1945) và Hội nghị Potsdam (7–8/1945) đã đặt Cách mạng Tháng Tám 1945 của Việt Nam trước tình thế khách quan nào?',
          options: [
            {
              id: 'a',
              text: 'Xóa bỏ hoàn toàn mọi nguy cơ can thiệp của các cường quốc nước ngoài vào Đông Dương',
              isCorrect: false,
            },
            {
              id: 'b',
              text: 'Vừa tạo thời cơ ngắn ngủi khi Nhật đầu hàng, vừa đặt ra thách thức quân Đồng minh sẽ tiến vào giải giáp quân Nhật',
              isCorrect: true,
            },
            {
              id: 'c',
              text: 'Công nhận ngay lập tức nền độc lập của Việt Nam trên toàn bộ lãnh thổ từ trước tháng 8/1945',
              isCorrect: false,
            },
            {
              id: 'd',
              text: 'Buộc phát xít Đức trực tiếp rút quân khỏi miền Bắc Việt Nam',
              isCorrect: false,
            },
          ],
          explanation:
            'Từ khi Nhật đầu hàng Đồng minh (8/1945) đến trước khi quân Đồng minh vào Đông Dương giải giáp theo thỏa thuận Potsdam là "thời cơ ngàn năm có một" để nhân dân ta tổng khởi nghĩa giành chính quyền với tư cách người chủ đất nước.',
        },
        {
          type: 'SINGLE_CHOICE',
          difficulty: 'HARD',
          prompt:
            'Bài học nghệ thuật lãnh đạo xuyên suốt kết nối khởi nghĩa Lam Sơn (TK XV), phong trào Tây Sơn (TK XVIII) với hai cuộc kháng chiến cứu nước (1945 – 1975) ở Việt Nam là gì?',
          options: [
            {
              id: 'a',
              text: 'Chỉ dựa duy nhất vào phòng tuyến quân sự kiên cố mà bỏ qua ngoại giao',
              isCorrect: false,
            },
            {
              id: 'b',
              text: 'Phát huy sức mạnh đại đoàn kết toàn dân và kết hợp chặt chẽ đấu tranh quân sự với chính trị, ngoại giao',
              isCorrect: true,
            },
            {
              id: 'c',
              text: 'Tránh mọi hình thức đàm phán hòa bình sau khi giành thắng lợi quyết định',
              isCorrect: false,
            },
            {
              id: 'd',
              text: 'Phụ thuộc hoàn toàn vào viện trợ bên ngoài để quyết định vận mệnh dân tộc',
              isCorrect: false,
            },
          ],
          explanation:
            'Từ chiến lược "tâm công" – hội thề Đông Quan thời Lam Sơn đến thế trận "đánh – đàm" tại Geneva (1954) và Paris (1973), lịch sử Việt Nam khẳng định sức mạnh tổng hợp của khối đại đoàn kết toàn dân kết hợp quân sự – chính trị – ngoại giao. (SGK Lịch sử 11–12 GDPT 2018).',
        },
        {
          type: 'TRUE_FALSE',
          difficulty: 'MEDIUM',
          prompt:
            'Ngày 11/1/2007, Việt Nam chính thức trở thành thành viên thứ 150 của Tổ chức Thương mại Thế giới (WTO).',
          correctAnswer: true,
          explanation:
            'Đúng. Ngày 11/1/2007 đánh dấu Việt Nam chính thức gia nhập WTO (thành viên thứ 150), đưa nền kinh tế nước ta hội nhập toàn diện vào hệ thống thương mại toàn cầu.',
        },
        {
          type: 'TRUE_FALSE',
          difficulty: 'HARD',
          prompt:
            'Sự tan rã của Liên Xô năm 1991 đã làm đảo ngược xu thế toàn cầu hóa và đưa thế giới quay trở lại đối đầu hai phe quân sự như thập niên 1950.',
          correctAnswer: false,
          explanation:
            'Sai. Sự tan rã của Liên Xô (12/1991) đánh dấu sụp đổ hoàn toàn của Trật tự hai cực Ianta, thúc đẩy thế giới chuyển sang xu thế đa cực, hòa hoãn, đối thoại, hợp tác và đẩy mạnh toàn cầu hóa kinh tế. (SGK Lịch sử 12 GDPT 2018).',
        },
        {
          type: 'MULTIPLE_CHOICE',
          difficulty: 'MEDIUM',
          prompt:
            'Chọn những yếu tố quốc tế trực tiếp tạo điều kiện khách quan thuận lợi cho thắng lợi của Cách mạng Tháng Tám năm 1945 ở Việt Nam:',
          options: [
            {
              id: 'a',
              text: 'Chiến thắng của phe Đồng minh trong cuộc chiến chống chủ nghĩa phát xít',
              isCorrect: true,
            },
            {
              id: 'b',
              text: 'Phát xít Nhật tuyên bố đầu hàng Đồng minh không điều kiện (8/1945)',
              isCorrect: true,
            },
            {
              id: 'c',
              text: 'Hiệp hội các quốc gia Đông Nam Á (ASEAN) ra đời ủng hộ Việt Nam',
              isCorrect: false,
            },
            {
              id: 'd',
              text: 'Việt Nam chính thức gia nhập Liên Hợp Quốc với tư cách thành viên thứ 149',
              isCorrect: false,
            },
          ],
          explanation:
            'Thắng lợi của Đồng minh và sự đầu hàng của Nhật (8/1945) là điều kiện khách quan then chốt. ASEAN ra đời năm 1967 và Việt Nam gia nhập Liên Hợp Quốc năm 1977 (sau năm 1945 rất lâu).',
        },
        {
          type: 'MULTIPLE_CHOICE',
          difficulty: 'HARD',
          prompt:
            'Chọn những nhận định chính xác phản ánh đúng đường lối đối ngoại và vị thế hội nhập quốc tế của Việt Nam giai đoạn 1986 – 2025:',
          options: [
            {
              id: 'a',
              text: 'Kiên định đường lối đối ngoại độc lập, tự chủ, hòa bình, đa phương hóa, đa dạng hóa',
              isCorrect: true,
            },
            {
              id: 'b',
              text: 'Chủ động hội nhập khu vực và toàn cầu qua các dấu mốc gia nhập ASEAN (1995) và WTO (2007)',
              isCorrect: true,
            },
            {
              id: 'c',
              text: 'Cùng ASEAN đón nhận Timor-Leste trở thành thành viên thứ 11 vào tháng 10/2025',
              isCorrect: true,
            },
            {
              id: 'd',
              text: 'Đóng cửa nền kinh tế và từ chối tham gia các cơ chế đa phương của Liên Hợp Quốc',
              isCorrect: false,
            },
          ],
          explanation:
            'Từ Đổi mới 1986 đến 2025, Việt Nam từng bước trở thành thành viên tích cực, có trách nhiệm của cộng đồng quốc tế, tham gia sâu vào Liên Hợp Quốc, ASEAN (mở rộng 11 nước năm 2025) và WTO.',
        },
        {
          type: 'ORDERING',
          difficulty: 'HARD',
          prompt:
            'Sắp xếp 4 sự kiện gắn kết lịch sử Việt Nam và quốc tế sau theo đúng trình tự thời gian từ sớm đến muộn:',
          items: [
            {
              id: 'yen-tu-2025',
              label:
                'UNESCO ghi danh quần thể Yên Tử – Vĩnh Nghiêm – Côn Sơn, Kiếp Bạc',
            },
            {
              id: 'vn-un-1977',
              label: 'Việt Nam trở thành thành viên thứ 149 của Liên Hợp Quốc',
            },
            {
              id: 'dbp-1954',
              label:
                'Chiến thắng Điện Biên Phủ kết thúc ách thống trị thực dân Pháp',
            },
            {
              id: 'us-asean-1995',
              label:
                'Việt Nam bình thường hóa quan hệ với Mỹ và gia nhập ASEAN',
            },
          ],
          correctOrder: [
            'dbp-1954',
            'vn-un-1977',
            'us-asean-1995',
            'yen-tu-2025',
          ],
          explanation:
            'Thứ tự đúng: Điện Biên Phủ (7/5/1954) → Gia nhập Liên Hợp Quốc (20/9/1977) → Bình thường hóa Việt – Mỹ (11/7/1995) & gia nhập ASEAN (28/7/1995) → Yên Tử – Vĩnh Nghiêm – Côn Sơn, Kiếp Bạc được UNESCO công nhận (12/7/2025).',
        },
        {
          type: 'MATCHING',
          difficulty: 'HARD',
          prompt:
            'Nối mỗi sự kiện trọng đại của Việt Nam ở cột trái với bối cảnh hoặc tác động quốc tế tương ứng ở cột phải:',
          leftItems: [
            { id: 's-dbp', label: 'Chiến thắng Điện Biên Phủ (5/1954)' },
            { id: 's-doimoi', label: 'Đường lối Đổi mới (12/1986)' },
            { id: 's-asean95', label: 'Việt Nam gia nhập ASEAN (7/1995)' },
            { id: 's-charter07', label: 'Ký Hiến chương ASEAN (11/2007)' },
          ],
          rightItems: [
            {
              id: 'e-charter07',
              label: 'Tạo khuôn khổ pháp lý hình thành Cộng đồng ASEAN (2015)',
            },
            {
              id: 'e-dbp',
              label:
                'Buộc Pháp và các cường quốc ký Hiệp định Geneva về Đông Dương',
            },
            {
              id: 'e-asean95',
              label:
                'Chuyển cục diện Đông Nam Á từ đối đầu sang đối thoại, hợp tác',
            },
            {
              id: 'e-doimoi',
              label:
                'Thích ứng xu thế cải cách, hòa hoãn giai đoạn cuối Chiến tranh Lạnh',
            },
          ],
          correctPairs: [
            { leftId: 's-dbp', rightId: 'e-dbp' },
            { leftId: 's-doimoi', rightId: 'e-doimoi' },
            { leftId: 's-asean95', rightId: 'e-asean95' },
            { leftId: 's-charter07', rightId: 'e-charter07' },
          ],
          explanation:
            'Mỗi bước ngoặt của Việt Nam đều gắn chặt với chuyển động quốc tế: Điện Biên Phủ (7/5/1954) quyết định kết quả Geneva (1954); Đổi mới (1986) hòa nhịp xu thế hòa hoãn; gia nhập ASEAN (1995) và Hiến chương ASEAN (2007) định hình cộng đồng khu vực thống nhất.',
        },
        {
          type: 'FILL_IN_BLANK',
          difficulty: 'EASY',
          prompt:
            'Điền tên viết tắt của tổ chức thương mại toàn cầu mà Việt Nam chính thức gia nhập ngày 11/1/2007: "____".',
          acceptedAnswers: [
            'WTO',
            'wto',
            'Tổ chức Thương mại Thế giới',
            'To chuc Thuong mai The gioi',
          ],
          caseSensitive: false,
          explanation:
            'Ngày 11/1/2007, Việt Nam gia nhập WTO với tư cách thành viên thứ 150, đánh dấu mốc hội nhập kinh tế quốc tế sâu rộng.',
        },
        {
          type: 'FILL_IN_BLANK',
          difficulty: 'MEDIUM',
          prompt:
            'Điền tên nhà bác học kiệt xuất Việt Nam (1726 – 1784) được UNESCO thông qua nghị quyết vinh danh ngày 31/10/2025 nhân kỷ niệm 300 năm ngày sinh: "____".',
          acceptedAnswers: [
            'Lê Quý Đôn',
            'Le Quy Don',
            'Quế Đường',
            'Que Duong',
          ],
          caseSensitive: false,
          explanation:
            'Ngày 31/10/2025, tại Kỳ họp lần thứ 43 Đại hội đồng UNESCO ở Samarkand (Uzbekistan), UNESCO vinh danh danh nhân văn hóa Lê Quý Đôn (2/8/1726 – 2/8/2026) vì những đóng góp lớn cho tri thức, văn hóa và giáo dục nhân loại.',
        },
      ],
    },
  ];
