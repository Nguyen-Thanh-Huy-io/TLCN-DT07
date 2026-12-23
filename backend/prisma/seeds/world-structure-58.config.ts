export type WorldEraParentSlug =
  | 'the-gioi-co-dai'
  | 'the-gioi-trung-dai'
  | 'the-gioi-can-dai'
  | 'the-gioi-hien-dai';

export interface WorldParentEraUpdate {
  readonly slug: WorldEraParentSlug;
  readonly name: string;
  readonly eyebrow: string;
  readonly description: string;
  readonly displayOrder: number;
}

export interface ExistingWorldTimelineUpdate {
  readonly slug: string;
  readonly parentSlug: WorldEraParentSlug;
  readonly title: string;
  readonly eyebrow: string;
  readonly description: string;
  readonly displayOrder: number;
  readonly minYear: number;
  readonly maxYear: number;
  readonly targetNodes: number;
}

export interface NewWorldTimelineSpec {
  readonly slug: string;
  readonly parentSlug: WorldEraParentSlug;
  readonly title: string;
  readonly eyebrow: string;
  readonly description: string;
  readonly displayOrder: number;
  readonly minYear: number;
  readonly maxYear: number;
  readonly targetNodes: number;
  readonly matchPattern: RegExp;
  readonly preferredSourceTopicSlugs: readonly string[];
}

export const WORLD_PARENT_ERA_UPDATES: readonly WorldParentEraUpdate[] = [
  {
    slug: 'the-gioi-co-dai',
    name: 'Thế giới Cổ đại & Các nền văn minh sơ khai',
    eyebrow: 'Khởi thủy – Thế kỷ V',
    description:
      'Từ thời tiền sử, cách mạng nông nghiệp đến các nền văn minh Ai Cập, Lưỡng Hà, Ba Tư, Ấn Độ, Trung Hoa, Hy Lạp, La Mã, châu Phi, Đông Nam Á và châu Mỹ cổ đại.',
    displayOrder: 101,
  },
  {
    slug: 'the-gioi-trung-dai',
    name: 'Thế giới Trung đại & Giao lưu Đông – Tây',
    eyebrow: 'Thế kỷ V – Thế kỷ XV',
    description:
      'Tây Âu phong kiến, Byzantine, văn minh Hồi giáo, Thập tự chinh, Ottoman, Mông Cổ, Con đường Tơ lụa cùng các quốc gia Đông Á, Nam Á, Đông Nam Á, châu Phi và châu Mỹ tiền Columbus.',
    displayOrder: 102,
  },
  {
    slug: 'the-gioi-can-dai',
    name: 'Thế giới Cận đại & Những cuộc cách mạng',
    eyebrow: 'Thế kỷ XV – 1914',
    description:
      'Phục hưng, Cải cách tôn giáo, Phát kiến địa lý, Khai sáng, các cuộc cách mạng tư sản, Công nghiệp, hình thành các quốc gia dân tộc và biến động Á – Phi – Mỹ Latinh đến trước năm 1914.',
    displayOrder: 103,
  },
  {
    slug: 'the-gioi-hien-dai',
    name: 'Thế giới Hiện đại & Toàn cầu hóa',
    eyebrow: '1914 – 2025',
    description:
      'Hai cuộc Thế chiến, Cách mạng Nga, Chiến tranh Lạnh, phi thực dân hóa, trỗi dậy của châu Á, hội nhập quốc tế, cách mạng số và chinh phục vũ trụ đến năm 2025.',
    displayOrder: 104,
  },
];

export const EXISTING_WORLD_TIMELINE_UPDATES: readonly ExistingWorldTimelineUpdate[] =
  [
    // #101 Cổ đại
    {
      slug: 'tien-su-nguon-goc-van-minh',
      parentSlug: 'the-gioi-co-dai',
      title: 'Tiền sử & Nguồn gốc loài người',
      eyebrow: 'Khởi thủy – ~10.000 TCN',
      description:
        'Tiến hóa loài người, công cụ đá, lửa và đời sống săn bắt – hái lượm.',
      displayOrder: 110,
      minYear: -5000000,
      maxYear: -3000,
      targetNodes: 15,
    },
    {
      slug: 'van-minh-ai-cap-co-dai',
      parentSlug: 'the-gioi-co-dai',
      title: 'Văn minh Ai Cập cổ đại',
      eyebrow: '~3100 TCN – 30 TCN',
      description:
        'Các vương triều Pharaoh, kim tự tháp, tôn giáo, chữ tượng hình và lưu vực sông Nile.',
      displayOrder: 111,
      minYear: -5000,
      maxYear: -30,
      targetNodes: 30,
    },
    {
      slug: 'van-minh-luong-ha-can-dong',
      parentSlug: 'the-gioi-co-dai',
      title: 'Văn minh Lưỡng Hà cổ đại',
      eyebrow: '~3500 TCN – 539 TCN',
      description:
        'Sumer, Akkad, Babylon, Assyria, chữ hình nêm và bộ luật Hammurabi.',
      displayOrder: 112,
      minYear: -5000,
      maxYear: -330,
      targetNodes: 30,
    },
    {
      slug: 'van-minh-an-do-co-trung-dai',
      parentSlug: 'the-gioi-co-dai',
      title: 'Văn minh Ấn Độ cổ đại',
      eyebrow: '~2500 TCN – Thế kỷ V',
      description:
        'Sông Ấn, thời kỳ Veda, đế chế Maurya, Ashoka, Gupta và sự ra đời của Phật giáo.',
      displayOrder: 113,
      minYear: -2500,
      maxYear: 550,
      targetNodes: 20,
    },
    {
      slug: 'van-minh-trung-hoa-co-trung-dai',
      parentSlug: 'the-gioi-co-dai',
      title: 'Văn minh Trung Hoa cổ đại',
      eyebrow: '~2200 TCN – Thế kỷ V',
      description:
        'Hạ, Thương, Chu, Xuân Thu – Chiến Quốc, Tần và Hán đặt nền tảng văn minh Hoa Hạ.',
      displayOrder: 114,
      minYear: -2200,
      maxYear: 589,
      targetNodes: 25,
    },
    {
      slug: 'van-minh-hy-lap-co-dai',
      parentSlug: 'the-gioi-co-dai',
      title: 'Hy Lạp cổ đại & Thời kỳ Hy Lạp hóa',
      eyebrow: '~2000 TCN – 146 TCN',
      description:
        'Crete, Mycenae, Athens, Sparta, triết học cổ điển và đế chế Alexander Đại đế.',
      displayOrder: 115,
      minYear: -2000,
      maxYear: -146,
      targetNodes: 25,
    },
    {
      slug: 'van-minh-la-ma-co-dai',
      parentSlug: 'the-gioi-co-dai',
      title: 'Cộng hòa & Đế chế La Mã',
      eyebrow: '509 TCN – 476 SCN',
      description:
        'Cộng hòa La Mã, Caesar, Augustus, Kitô giáo và sự sụp đổ của Tây La Mã.',
      displayOrder: 116,
      minYear: -753,
      maxYear: 476,
      targetNodes: 30,
    },
    {
      slug: 'van-minh-chau-my-co-dai',
      parentSlug: 'the-gioi-co-dai',
      title: 'Các nền văn minh châu Mỹ cổ đại',
      eyebrow: '~1200 TCN – Thế kỷ V',
      description:
        'Olmec, Maya sơ kỳ, Norte Chico, Chavín và Teotihuacan.',
      displayOrder: 117,
      minYear: -3000,
      maxYear: 900,
      targetNodes: 20,
    },
    // #102 Trung đại
    {
      slug: 'tay-au-trung-dai-phong-kien',
      parentSlug: 'the-gioi-trung-dai',
      title: 'Tây Âu Trung đại & Chế độ phong kiến',
      eyebrow: 'Thế kỷ V – XV',
      description:
        'Vương quốc Frank, Charlemagne, lãnh địa, thành thị trung đại, Giáo hội và dịch bệnh.',
      displayOrder: 118,
      minYear: 400,
      maxYear: 1500,
      targetNodes: 30,
    },
    {
      slug: 'the-gioi-a-rap-hoi-giao',
      parentSlug: 'the-gioi-trung-dai',
      title: 'Sự hình thành & Phát triển của văn minh Hồi giáo',
      eyebrow: '570 – Thế kỷ XV',
      description:
        'Muhammad, các Caliphate, thời hoàng kim Abbasid, khoa học và văn hóa Hồi giáo.',
      displayOrder: 119,
      minYear: 570,
      maxYear: 1500,
      targetNodes: 30,
    },
    {
      slug: 'giao-luu-dong-tay-a-au-trung-dai',
      parentSlug: 'the-gioi-trung-dai',
      title: 'Con đường Tơ lụa & Giao lưu Á – Âu',
      eyebrow: 'Thế kỷ II TCN – XVI',
      description:
        'Thương mại lục địa và hàng hải, truyền bá tôn giáo và kỹ thuật giữa Đông – Tây.',
      displayOrder: 120,
      minYear: -200,
      maxYear: 1600,
      targetNodes: 20,
    },
    // #103 Cận đại
    {
      slug: 'phuc-hung-cai-cach-ton-giao',
      parentSlug: 'the-gioi-can-dai',
      title: 'Phong trào Phục hưng & Cải cách tôn giáo',
      eyebrow: 'Thế kỷ XIV – XVII',
      description:
        'Chủ nghĩa nhân văn, nghệ thuật Phục hưng, kỹ thuật in và phong trào Tin Lành.',
      displayOrder: 121,
      minYear: 1300,
      maxYear: 1650,
      targetNodes: 25,
    },
    {
      slug: 'phat-kien-dia-ly-thuoc-dia',
      parentSlug: 'the-gioi-can-dai',
      title: 'Phát kiến địa lý & Giao lưu liên lục địa',
      eyebrow: '1415 – Thế kỷ XVIII',
      description:
        'Các hải trình Columbus, Vasco da Gama, Magellan và cuộc trao đổi Columbia.',
      displayOrder: 122,
      minYear: 1415,
      maxYear: 1800,
      targetNodes: 25,
    },
    {
      slug: 'cach-mang-khoa-hoc-khai-sang',
      parentSlug: 'the-gioi-can-dai',
      title: 'Cách mạng Khoa học & Thời đại Khai sáng',
      eyebrow: 'Thế kỷ XVI – XVIII',
      description:
        'Copernicus, Galileo, Newton cùng các nhà tư tưởng Locke, Rousseau, Montesquieu.',
      displayOrder: 123,
      minYear: 1540,
      maxYear: 1800,
      targetNodes: 20,
    },
    {
      slug: 'cach-mang-tu-san-dan-toc',
      parentSlug: 'the-gioi-can-dai',
      title: 'Cách mạng Pháp & Thời đại Napoleon',
      eyebrow: '1789 – 1815',
      description:
        'Cách mạng Pháp 1789, nền cộng hòa, đế chế Napoleon và Hội nghị Vienna.',
      displayOrder: 124,
      minYear: 1770,
      maxYear: 1850,
      targetNodes: 30,
    },
    {
      slug: 'cach-mang-cong-nghiep-the-ky-xix',
      parentSlug: 'the-gioi-can-dai',
      title: 'Cách mạng Công nghiệp lần thứ nhất & thứ hai',
      eyebrow: '1760 – 1914',
      description:
        'Máy hơi nước, cơ khí hóa, đường sắt, điện khí hóa và nền công nghiệp hiện đại.',
      displayOrder: 125,
      minYear: 1760,
      maxYear: 1914,
      targetNodes: 30,
    },
    // #104 Hiện đại
    {
      slug: 'the-chien-thu-nhat-giua-hai-cuoc-chien',
      parentSlug: 'the-gioi-hien-dai',
      title: 'Chiến tranh thế giới thứ nhất (1914 – 1918)',
      eyebrow: '1914 – 1918',
      description:
        'Nguyên nhân, các mặt trận chính, diễn biến bước ngoặt và kết thúc năm 1918.',
      displayOrder: 126,
      minYear: 1914,
      maxYear: 1919,
      targetNodes: 25,
    },
    {
      slug: 'the-chien-thu-hai-1939-1945',
      parentSlug: 'the-gioi-hien-dai',
      title: 'Chiến tranh thế giới thứ hai (1939 – 1945)',
      eyebrow: '1939 – 1945',
      description:
        'Châu Âu, mặt trận Xô – Đức, Thái Bình Dương, Holocaust và trật tự thế giới mới.',
      displayOrder: 127,
      minYear: 1939,
      maxYear: 1945,
      targetNodes: 45,
    },
    {
      slug: 'chien-tranh-lanh-phi-thuc-dan-hoa',
      parentSlug: 'the-gioi-hien-dai',
      title: 'Chiến tranh Lạnh & Trật tự thế giới hai cực',
      eyebrow: '1945 – 1991',
      description:
        'Đối đầu Mỹ – Liên Xô, NATO, Warszawa, khủng hoảng Cuba, hòa hoãn và kết thúc.',
      displayOrder: 128,
      minYear: 1945,
      maxYear: 1991,
      targetNodes: 40,
    },
    {
      slug: 'toan-cau-hoa-the-gioi-duong-dai',
      parentSlug: 'the-gioi-hien-dai',
      title: 'Toàn cầu hóa & Thế giới đương đại',
      eyebrow: '1991 – 2025',
      description:
        'Hội nhập kinh tế, trật tự đa cực, khủng bố, dịch bệnh và biến đổi khí hậu.',
      displayOrder: 129,
      minYear: 1991,
      maxYear: 2025,
      targetNodes: 25,
    },
  ];

export const NEW_WORLD_TIMELINE_SPECS: readonly NewWorldTimelineSpec[] = [
  // === #101 Cổ đại (#130 – #133) ===
  {
    slug: 'can-dong-ba-tu-co-dai',
    parentSlug: 'the-gioi-co-dai',
    title: 'Cận Đông & Đế chế Ba Tư cổ đại',
    eyebrow: '~2000 TCN – 330 TCN',
    description: 'Phoenicia, Israel cổ đại, Hittite và đế chế Ba Tư Achaemenid.',
    displayOrder: 130,
    minYear: -3500,
    maxYear: -300,
    targetNodes: 20,
    matchPattern:
      /Ba Tư|Persia|Achaemenid|Phoenicia|Israel|Do Thái|Hittite|Cyrus|Darius|Cận Đông|Canaan|Elam|Lydia/i,
    preferredSourceTopicSlugs: ['van-minh-luong-ha-can-dong'],
  },
  {
    slug: 'van-minh-chau-phi-co-dai',
    parentSlug: 'the-gioi-co-dai',
    title: 'Các nền văn minh châu Phi cổ đại',
    eyebrow: '~2500 TCN – Thế kỷ VI',
    description: 'Nubia, Kush, Carthage, Aksum và các cộng đồng châu Phi cổ.',
    displayOrder: 131,
    minYear: -3500,
    maxYear: 700,
    targetNodes: 20,
    matchPattern:
      /Châu Phi|Africa|Nubia|Kush|Kushite|Carthage|Aksum|Axum|Ethiopia|Bantu|Punic|Hannibal|Sahara|Berber|Meroë|Meroe/i,
    preferredSourceTopicSlugs: ['van-minh-ai-cap-co-dai', 'van-minh-la-ma-co-dai'],
  },
  {
    slug: 'dong-nam-a-co-dai',
    parentSlug: 'the-gioi-co-dai',
    title: 'Đông Nam Á thời cổ đại',
    eyebrow: '~2000 TCN – Thế kỷ VII',
    description:
      'Văn hóa đồ đồng, giao thương hàng hải và các quốc gia sơ kỳ Phù Nam, Champa.',
    displayOrder: 132,
    minYear: -2000,
    maxYear: 700,
    targetNodes: 20,
    matchPattern:
      /Đông Nam Á|Phù Nam|Champa|Khmer|Srivijaya|Java|Ấn Độ hóa|Angkor|Polynesia|Thái Bình Dương|Malay/i,
    preferredSourceTopicSlugs: [
      'tien-su-nguon-goc-van-minh',
      'van-minh-an-do-co-trung-dai',
      'giao-luu-dong-tay-a-au-trung-dai',
    ],
  },
  {
    slug: 'cach-mang-nong-nghiep-van-minh',
    parentSlug: 'the-gioi-co-dai',
    title: 'Cách mạng Nông nghiệp & Sự hình thành văn minh',
    eyebrow: '~10.000 TCN – 2.000 TCN',
    description:
      'Thuần hóa cây trồng – vật nuôi, định cư, luyện kim, đô thị, chữ viết và nhà nước sơ khai.',
    displayOrder: 133,
    minYear: -12000,
    maxYear: -2000,
    targetNodes: 15,
    matchPattern:
      /nông nghiệp|thuần hóa|đá mới|Neolithic|đồ đồng|đô thị|chữ viết|tượng hình|tiết hình|Cuneiform|Jericho|chăn nuôi|gốm/i,
    preferredSourceTopicSlugs: [
      'tien-su-nguon-goc-van-minh',
      'van-minh-luong-ha-can-dong',
    ],
  },
  // === #102 Trung đại (#134 – #142) ===
  {
    slug: 'de-quoc-byzantine-dong-au',
    parentSlug: 'the-gioi-trung-dai',
    title: 'Đế quốc Byzantine & Đông Âu Trung đại',
    eyebrow: '330 – 1453',
    description:
      'Constantinople, Justinian, Chính thống giáo và sự hình thành các quốc gia Slav.',
    displayOrder: 134,
    minYear: 330,
    maxYear: 1453,
    targetNodes: 20,
    matchPattern:
      /Byzantine|Byzantium|Constantinople|Justinian|Đông La Mã|Chính thống giáo|Slav|Kievan Rus|Nga cổ|Constantine|Hagia Sophia/i,
    preferredSourceTopicSlugs: [
      'tay-au-trung-dai-phong-kien',
      'van-minh-la-ma-co-dai',
    ],
  },
  {
    slug: 'de-quoc-mong-co-han-quoc',
    parentSlug: 'the-gioi-trung-dai',
    title: 'Đế quốc Mông Cổ & Các hãn quốc',
    eyebrow: '1206 – Thế kỷ XIV',
    description:
      'Thành Cát Tư Hãn, các cuộc chinh phục Á – Âu và sự phân chia thành các hãn quốc.',
    displayOrder: 135,
    minYear: 1150,
    maxYear: 1500,
    targetNodes: 25,
    matchPattern:
      /Mông Cổ|Mongol|Thành Cát Tư Hãn|Genghis|Hốt Tất Liệt|Kublai|Hãn quốc|Kim Trướng|Batu|Hulegu|Chagatai|Timur|Tamerlane|nhà Nguyên|Marco Polo/i,
    preferredSourceTopicSlugs: [
      'giao-luu-dong-tay-a-au-trung-dai',
      'van-minh-trung-hoa-co-trung-dai',
    ],
  },
  {
    slug: 'trung-quoc-trung-dai',
    parentSlug: 'the-gioi-trung-dai',
    title: 'Trung Quốc thời Trung đại',
    eyebrow: '581 – 1500',
    description:
      'Các triều đại Tùy, Đường, Tống, Nguyên, đầu Minh với khoa cử và tứ đại phát minh.',
    displayOrder: 136,
    minYear: 500,
    maxYear: 1600,
    targetNodes: 25,
    matchPattern:
      /nhà Tùy|nhà Đường|nhà Tống|nhà Nguyên|nhà Minh|Đường Thái Tông|Tống|khoa cử|Trung Quốc|Trung Hoa|Trường An|Khổng Tử|thuốc súng|la bàn/i,
    preferredSourceTopicSlugs: [
      'van-minh-trung-hoa-co-trung-dai',
      'giao-luu-dong-tay-a-au-trung-dai',
    ],
  },
  {
    slug: 'nhat-ban-trieu-tien-trung-dai',
    parentSlug: 'the-gioi-trung-dai',
    title: 'Nhật Bản & Bán đảo Triều Tiên Trung đại',
    eyebrow: 'Thế kỷ VI – XVI',
    description:
      'Heian, Samurai, Mạc phủ Kamakura – Ashikaga, Tam Quốc Triều Tiên, Goryeo và Joseon.',
    displayOrder: 137,
    minYear: 400,
    maxYear: 1600,
    targetNodes: 20,
    matchPattern:
      /Nhật Bản|Samurai|Mạc phủ|Heian|Kamakura|Shogun|Triều Tiên|Cao Ly|Goryeo|Joseon|Silla|Nara|Ashikaga|Kyoto/i,
    preferredSourceTopicSlugs: [
      'giao-luu-dong-tay-a-au-trung-dai',
      'van-minh-trung-hoa-co-trung-dai',
    ],
  },
  {
    slug: 'an-do-trung-dai',
    parentSlug: 'the-gioi-trung-dai',
    title: 'Ấn Độ thời Trung đại',
    eyebrow: 'Thế kỷ VI – XV',
    description:
      'Các vương quốc khu vực, Chola, Rajput, Vương quốc Hồi giáo Delhi và giao thoa văn hóa.',
    displayOrder: 138,
    minYear: 500,
    maxYear: 1550,
    targetNodes: 25,
    matchPattern:
      /Ấn Độ|Chola|Delhi|Hồi giáo Ấn|Mughal|Gupta|Rajput|Nalanda|Hindu|Phật giáo|Vijayanagara/i,
    preferredSourceTopicSlugs: [
      'van-minh-an-do-co-trung-dai',
      'the-gioi-a-rap-hoi-giao',
    ],
  },
  {
    slug: 'dong-nam-a-trung-dai',
    parentSlug: 'the-gioi-trung-dai',
    title: 'Các vương quốc Đông Nam Á Trung đại',
    eyebrow: 'Thế kỷ VII – XVI',
    description:
      'Khmer, Angkor, Pagan, Srivijaya, Majapahit, Ayutthaya, Champa và giao thương biển.',
    displayOrder: 139,
    minYear: 600,
    maxYear: 1600,
    targetNodes: 30,
    matchPattern:
      /Đông Nam Á|Khmer|Angkor|Pagan|Bagan|Srivijaya|Majapahit|Ayutthaya|Malacca|Xiêm|Miến Điện|Java|Sumatra|Borobudur|Champa/i,
    preferredSourceTopicSlugs: [
      'giao-luu-dong-tay-a-au-trung-dai',
      'van-minh-an-do-co-trung-dai',
    ],
  },
  {
    slug: 'thap-tu-chinh-de-che-ottoman',
    parentSlug: 'the-gioi-trung-dai',
    title: 'Các cuộc Thập tự chinh & Sự trỗi dậy của Ottoman',
    eyebrow: '1095 – 1683',
    description:
      'Thập tự chinh, Saladin, các quốc gia Thập tự, Ottoman và sự kiện Constantinople 1453.',
    displayOrder: 140,
    minYear: 1095,
    maxYear: 1683,
    targetNodes: 25,
    matchPattern:
      /Thập tự chinh|Crusade|Saladin|Ottoman|Constantinople|Mehmed|Suleiman|Thổ Nhĩ Kỳ|Jerusalem|Seljuk|Lepanto/i,
    preferredSourceTopicSlugs: [
      'the-gioi-a-rap-hoi-giao',
      'tay-au-trung-dai-phong-kien',
    ],
  },
  {
    slug: 'vuong-quoc-chau-phi-trung-dai',
    parentSlug: 'the-gioi-trung-dai',
    title: 'Các vương quốc châu Phi Trung đại',
    eyebrow: 'Thế kỷ VI – XVI',
    description:
      'Ghana, Mali, Songhai, Đại Zimbabwe, thương mại xuyên Sahara và duyên hải Swahili.',
    displayOrder: 141,
    minYear: 500,
    maxYear: 1600,
    targetNodes: 20,
    matchPattern:
      /Ghana|Mali|Songhai|Zimbabwe|Mansa Musa|Timbuktu|Swahili|Châu Phi|Sahara|Ethiopia|Sundiata/i,
    preferredSourceTopicSlugs: [
      'the-gioi-a-rap-hoi-giao',
      'giao-luu-dong-tay-a-au-trung-dai',
    ],
  },
  {
    slug: 'chau-my-truoc-columbus',
    parentSlug: 'the-gioi-trung-dai',
    title: 'Châu Mỹ trước thời Columbus',
    eyebrow: 'Thế kỷ VI – 1536',
    description:
      'Maya cổ điển, Toltec, Aztec, Inca và các cộng đồng bản địa châu Mỹ.',
    displayOrder: 142,
    minYear: 400,
    maxYear: 1550,
    targetNodes: 20,
    matchPattern:
      /Maya|Aztec|Inca|Toltec|Tenochtitlan|Machu Picchu|Columbus|Châu Mỹ|Cuzco|Teotihuacan/i,
    preferredSourceTopicSlugs: ['van-minh-chau-my-co-dai'],
  },
  // === #103 Cận đại (#143 – #151) ===
  {
    slug: 'cach-mang-anh-quan-chu-lap-hien',
    parentSlug: 'the-gioi-can-dai',
    title: 'Cách mạng Anh & Sự hình thành chế độ quân chủ lập hiến',
    eyebrow: '1640 – 1707',
    description:
      'Nội chiến Anh, Cromwell, Cách mạng Vinh quang 1688 và sự củng cố nghị viện.',
    displayOrder: 143,
    minYear: 1500,
    maxYear: 1800,
    targetNodes: 25,
    matchPattern:
      /Cách mạng Anh|Nội chiến Anh|Cromwell|Cách mạng Vinh quang|Quân chủ lập hiến|Tư sản Anh|Charles I|Charles II|James II|William|Nghị viện Anh|Parliament|Bill of Rights|Stuart|Tudor|Henry VIII|Elizabeth|Nước Anh|Vương quốc Anh|\bAnh\b|England|Britain|British|London|Locke|Hobbes|Magna Carta/i,
    preferredSourceTopicSlugs: [
      'cach-mang-tu-san-dan-toc',
      'cach-mang-khoa-hoc-khai-sang',
    ],
  },
  {
    slug: 'hinh-thanh-phat-trien-hoa-ky',
    parentSlug: 'the-gioi-can-dai',
    title: 'Sự hình thành & Phát triển của Hoa Kỳ',
    eyebrow: '1607 – 1914',
    description:
      '13 thuộc địa, chiến tranh giành độc lập, Hiến pháp 1787, Nội chiến Mỹ và bãi nô.',
    displayOrder: 144,
    minYear: 1607,
    maxYear: 1914,
    targetNodes: 25,
    matchPattern:
      /Hoa Kỳ|13 thuộc địa|Washington|Lincoln|Nội chiến Mỹ|Nội chiến Hoa Kỳ|Độc lập Mỹ|Hiến pháp Mỹ|nô lệ|Jefferson|Franklin|Gettysburg/i,
    preferredSourceTopicSlugs: [
      'cach-mang-tu-san-dan-toc',
      'cach-mang-cong-nghiep-the-ky-xix',
    ],
  },
  {
    slug: 'my-latinh-gianh-doc-lap',
    parentSlug: 'the-gioi-can-dai',
    title: 'Mỹ Latinh & Phong trào giành độc lập',
    eyebrow: 'Thế kỷ XVIII – 1914',
    description:
      'Thuộc địa Tây Ban Nha – Bồ Đào Nha, cách mạng Haiti, Bolívar và các quốc gia độc lập.',
    displayOrder: 145,
    minYear: 1700,
    maxYear: 1914,
    targetNodes: 25,
    matchPattern:
      /Mỹ Latinh|Latin|Haiti|Bolívar|Bolivar|San Martín|Mexico|Brazil|Argentina|Peru|Chile|Cuba|Colombia|Venezuela|Tây Ban Nha|Bồ Đào Nha/i,
    preferredSourceTopicSlugs: [
      'cach-mang-tu-san-dan-toc',
      'phat-kien-dia-ly-thuoc-dia',
    ],
  },
  {
    slug: 'chau-au-the-ky-xix-quoc-gia-dan-toc',
    parentSlug: 'the-gioi-can-dai',
    title: 'Châu Âu thế kỷ XIX & Sự hình thành các quốc gia dân tộc',
    eyebrow: '1815 – 1914',
    description:
      'Cách mạng 1848, thống nhất Đức – Ý, Đế quốc Nga và quan hệ cường quốc châu Âu.',
    displayOrder: 146,
    minYear: 1815,
    maxYear: 1914,
    targetNodes: 25,
    matchPattern:
      /1848|thống nhất Đức|Bismarck|thống nhất Ý|Garibaldi|Đế quốc Nga|Victoria|Áo-Hung|Pháp thế kỷ XIX|Phổ|Crimea|Cavour|Nga hoàng/i,
    preferredSourceTopicSlugs: [
      'cach-mang-cong-nghiep-the-ky-xix',
      'cach-mang-tu-san-dan-toc',
    ],
  },
  {
    slug: 'trung-quoc-minh-thanh-can-dai',
    parentSlug: 'the-gioi-can-dai',
    title: 'Trung Quốc thời Minh – Thanh & Khủng hoảng Cận đại',
    eyebrow: '1644 – 1912',
    description:
      'Cuối Minh, nhà Thanh, Chiến tranh Nha phiến, Thái Bình Thiên Quốc và Cách mạng Tân Hợi.',
    displayOrder: 147,
    minYear: 1500,
    maxYear: 1914,
    targetNodes: 25,
    matchPattern:
      /Trung Quốc|Trung Hoa|nhà Minh|nhà Thanh|Mãn Thanh|Nha phiến|Thái Bình Thiên Quốc|Tân Hợi|Tôn Trung Sơn|Nghĩa Hòa Đoàn|Khang Hy|Càn Long|Ung Chính|Từ Hi|Bắc Kinh|Hồng Kông|Nam Kinh|Minh – Thanh/i,
    preferredSourceTopicSlugs: [
      'van-minh-trung-hoa-co-trung-dai',
      'cach-mang-cong-nghiep-the-ky-xix',
    ],
  },
  {
    slug: 'nhat-ban-edo-duy-tan-minh-tri',
    parentSlug: 'the-gioi-can-dai',
    title: 'Nhật Bản thời Edo & Duy tân Minh Trị',
    eyebrow: '1603 – 1912',
    description:
      'Mạc phủ Tokugawa, mở cửa, Duy tân Minh Trị, công nghiệp hóa và chiến tranh Nga – Nhật.',
    displayOrder: 148,
    minYear: 1550,
    maxYear: 1914,
    targetNodes: 25,
    matchPattern:
      /Nhật Bản|Japan|Edo|Tokugawa|Minh Trị|Meiji|Samurai|Shogun|Mạc phủ|Oda Nobunaga|Toyotomi|Ieyasu|Kyoto|Tokyo|Perry|Nga.?Nhật|Trung.?Nhật/i,
    preferredSourceTopicSlugs: [
      'cach-mang-cong-nghiep-the-ky-xix',
      'phat-kien-dia-ly-thuoc-dia',
    ],
  },
  {
    slug: 'nam-a-tay-a-hoi-giao-can-dai',
    parentSlug: 'the-gioi-can-dai',
    title: 'Nam Á, Tây Á & Các đế chế Hồi giáo Cận đại',
    eyebrow: '1500 – 1914',
    description:
      'Mughal, Safavid, Ottoman cận đại, Ấn Độ thuộc Anh và các phong trào cải cách – nổi dậy.',
    displayOrder: 149,
    minYear: 1500,
    maxYear: 1914,
    targetNodes: 25,
    matchPattern:
      /Mughal|Safavid|Ottoman|Ấn Độ thuộc Anh|Sepoy|Đông Ấn|Akbar|Taj Mahal|Ba Tư|Iran|Ả Rập|Suez/i,
    preferredSourceTopicSlugs: [
      'the-gioi-a-rap-hoi-giao',
      'van-minh-an-do-co-trung-dai',
    ],
  },
  {
    slug: 'chu-nghia-thuc-dan-phan-chia-the-gioi',
    parentSlug: 'the-gioi-can-dai',
    title: 'Chủ nghĩa thực dân & Sự phân chia thế giới',
    eyebrow: '1500 – 1914',
    description:
      'Buôn bán nô lệ, xâm chiếm Đông Nam Á, châu Phi, châu Đại Dương và Hội nghị Berlin.',
    displayOrder: 150,
    minYear: 1500,
    maxYear: 1914,
    targetNodes: 25,
    matchPattern:
      /thực dân|thuộc địa|buôn bán nô lệ|bãi nô|đế quốc chủ nghĩa|Berlin 1884|Đông Nam Á|châu Phi|Ấn Độ|Hà Lan|Bồ Đào Nha/i,
    preferredSourceTopicSlugs: [
      'phat-kien-dia-ly-thuoc-dia',
      'cach-mang-cong-nghiep-the-ky-xix',
    ],
  },
  {
    slug: 'phong-trao-cong-nhan-chu-nghia-xa-hoi',
    parentSlug: 'the-gioi-can-dai',
    title: 'Phong trào công nhân & Sự ra đời của chủ nghĩa xã hội',
    eyebrow: '1800 – 1914',
    description:
      'Giai cấp công nhân, Marx, Engels, Quốc tế thứ nhất và Công xã Paris 1871.',
    displayOrder: 151,
    minYear: 1760,
    maxYear: 1917,
    targetNodes: 20,
    matchPattern:
      /công nhân|lao động|xã hội chủ nghĩa|cộng sản|Marx|\bMác\b|Engels|Ăng-ghen|Công xã Paris|Quốc tế thứ nhất|Quốc tế thứ hai|Tuyên ngôn Đảng Cộng sản|công đoàn|đình công|giai cấp|vô sản|Hiến chương|Chartist|Luddite|Fourier|Owen|Saint-Simon/i,
    preferredSourceTopicSlugs: ['cach-mang-cong-nghiep-the-ky-xix'],
  },
  // === #104 Hiện đại (#152 – #162) ===
  {
    slug: 'cach-mang-nga-hinh-thanh-lien-xo',
    parentSlug: 'the-gioi-hien-dai',
    title: 'Cách mạng Nga & Sự hình thành Liên Xô',
    eyebrow: '1917 – 1939',
    description:
      'Cách mạng tháng Hai, tháng Mười, nội chiến Nga, chính sách NEP và thành lập Liên Xô.',
    displayOrder: 152,
    minYear: 1914,
    maxYear: 1939,
    targetNodes: 25,
    matchPattern:
      /Cách mạng tháng Mười|Cách mạng tháng Hai|Cách mạng Nga|Lenin|Lê-nin|Bolshevik|Liên Xô|NEP|Stalin|Romanov|Hồng quân/i,
    preferredSourceTopicSlugs: ['the-chien-thu-nhat-giua-hai-cuoc-chien'],
  },
  {
    slug: 'the-gioi-giua-hai-cuoc-chien-1919-1939',
    parentSlug: 'the-gioi-hien-dai',
    title: 'Thế giới giữa hai cuộc chiến tranh (1919 – 1939)',
    eyebrow: '1919 – 1939',
    description:
      'Hệ thống Versailles, Hội Quốc Liên, Đại suy thoái 1929 và sự trỗi dậy của phát xít.',
    displayOrder: 153,
    minYear: 1919,
    maxYear: 1939,
    targetNodes: 25,
    matchPattern:
      /Versailles|Hội Quốc Liên|Đại suy thoái|phát xít|Hitler|Mussolini|Weimar|Tây Ban Nha|1929|1933|New Deal|Roosevelt|Munich/i,
    preferredSourceTopicSlugs: ['the-chien-thu-nhat-giua-hai-cuoc-chien'],
  },
  {
    slug: 'lien-xo-dong-au-lien-bang-nga',
    parentSlug: 'the-gioi-hien-dai',
    title: 'Liên Xô, Đông Âu & Liên bang Nga',
    eyebrow: '1945 – 2025',
    description:
      'Khối Đông Âu, cải tổ Perestroika, sự tan rã Liên Xô 1991 và nước Nga hậu Xô viết.',
    displayOrder: 154,
    minYear: 1945,
    maxYear: 2025,
    targetNodes: 30,
    matchPattern:
      /Liên Xô|Đông Âu|Gorbachev|Perestroika|Liên bang Nga|tan rã|Bức tường Berlin|Warszawa|Khrushchev|Brezhnev|Yeltsin|Putin|Ba Lan|Tiệp Khắc|Hungary/i,
    preferredSourceTopicSlugs: [
      'chien-tranh-lanh-phi-thuc-dan-hoa',
      'toan-cau-hoa-the-gioi-duong-dai',
    ],
  },
  {
    slug: 'hoa-ky-tay-au-nhat-ban-sau-1945',
    parentSlug: 'the-gioi-hien-dai',
    title: 'Hoa Kỳ, Tây Âu & Nhật Bản sau năm 1945',
    eyebrow: '1945 – 2025',
    description:
      'Kế hoạch Marshall, tái thiết Tây Âu, thần kỳ kinh tế Nhật Bản và xã hội Mỹ sau Thế chiến II.',
    displayOrder: 155,
    minYear: 1945,
    maxYear: 2025,
    targetNodes: 25,
    matchPattern:
      /Marshall|Nhật Bản|Tây Âu|Hoa Kỳ|Mỹ|kinh tế thần kỳ|Kennedy|Reagan|Thatcher|dân quyền|Martin Luther King|Nixon|Carter|Clinton|Obama/i,
    preferredSourceTopicSlugs: [
      'chien-tranh-lanh-phi-thuc-dan-hoa',
      'toan-cau-hoa-the-gioi-duong-dai',
    ],
  },
  {
    slug: 'trung-quoc-hien-dai',
    parentSlug: 'the-gioi-hien-dai',
    title: 'Trung Quốc hiện đại',
    eyebrow: '1914 – 2025',
    description:
      'Trung Hoa Dân Quốc, nội chiến, thành lập CHND Trung Hoa 1949 và cải cách mở cửa.',
    displayOrder: 156,
    minYear: 1914,
    maxYear: 2025,
    targetNodes: 30,
    matchPattern:
      /Trung Quốc|Mao Trạch Đông|Đặng Tiểu Bình|Cải cách mở cửa|Quốc Dân Đảng|Cộng hòa Nhân dân Trung Hoa|Tưởng Giới Thạch|Cách mạng Văn hóa|Vạn lý trường chinh|Bắc Kinh|Thượng Hải/i,
    preferredSourceTopicSlugs: [
      'chien-tranh-lanh-phi-thuc-dan-hoa',
      'toan-cau-hoa-the-gioi-duong-dai',
    ],
  },
  {
    slug: 'dong-nam-a-hien-dai-asean',
    parentSlug: 'the-gioi-hien-dai',
    title: 'Đông Nam Á hiện đại & ASEAN',
    eyebrow: '1945 – 2025',
    description:
      'Giải phóng dân tộc Đông Nam Á, xây dựng quốc gia, thành lập và mở rộng ASEAN.',
    displayOrder: 157,
    minYear: 1945,
    maxYear: 2025,
    targetNodes: 25,
    matchPattern:
      /ASEAN|Đông Nam Á|Indonesia|Singapore|Thái Lan|Philippines|Malaysia|Campuchia|Lào|Myanmar|Brunei|Đông Timor|Sukarno|Lý Quang Diệu/i,
    preferredSourceTopicSlugs: [
      'chien-tranh-lanh-phi-thuc-dan-hoa',
      'toan-cau-hoa-the-gioi-duong-dai',
    ],
  },
  {
    slug: 'nam-a-chau-phi-my-latinh-hien-dai',
    parentSlug: 'the-gioi-hien-dai',
    title: 'Nam Á, châu Phi & Mỹ Latinh hiện đại',
    eyebrow: '1945 – 2025',
    description:
      'Phi thực dân hóa, độc lập Ấn Độ, chống apartheid, cách mạng Cuba và phong trào Không liên kết.',
    displayOrder: 158,
    minYear: 1945,
    maxYear: 2025,
    targetNodes: 25,
    matchPattern:
      /Gandhi|Ấn Độ|Pakistan|Apartheid|Mandela|Cuba|Castro|phi thực dân|Châu Phi|Mỹ Latinh|Algeria|Bandung|Không liên kết|Nam Phi|Ai Cập|Nasser/i,
    preferredSourceTopicSlugs: [
      'chien-tranh-lanh-phi-thuc-dan-hoa',
      'toan-cau-hoa-the-gioi-duong-dai',
    ],
  },
  {
    slug: 'chien-tranh-xung-dot-khu-vuc',
    parentSlug: 'the-gioi-hien-dai',
    title: 'Các cuộc chiến tranh & Xung đột khu vực',
    eyebrow: '1945 – 2025',
    description:
      'Triều Tiên, Trung Đông, Afghanistan, vùng Vịnh, Balkan và các điểm nóng địa chính trị.',
    displayOrder: 159,
    minYear: 1945,
    maxYear: 2025,
    targetNodes: 25,
    matchPattern:
      /Chiến tranh Triều Tiên|Triều Tiên|Trung Đông|Israel|Palestine|Afghanistan|Vùng Vịnh|Iraq|Balkan|Yugoslavia|Nam Tư|Suez|Ukraina|Ukraine|Iran.?Iraq/i,
    preferredSourceTopicSlugs: [
      'chien-tranh-lanh-phi-thuc-dan-hoa',
      'toan-cau-hoa-the-gioi-duong-dai',
    ],
  },
  {
    slug: 'lien-hop-quoc-to-chuc-quoc-te',
    parentSlug: 'the-gioi-hien-dai',
    title: 'Liên Hợp Quốc & Các tổ chức quốc tế',
    eyebrow: '1945 – 2025',
    description:
      'Liên Hợp Quốc, EU, WTO, IMF, NATO và hệ thống hợp tác – luật pháp quốc tế hiện đại.',
    displayOrder: 160,
    minYear: 1945,
    maxYear: 2025,
    targetNodes: 25,
    matchPattern:
      /Liên Hợp Quốc|\bLHQ\b|\bUN\b|UNESCO|UNICEF|WHO|\bEU\b|Liên minh châu Âu|\bWTO\b|\bIMF\b|Ngân hàng Thế giới|Bretton Woods|NATO|Hội Quốc Liên|Tòa án Quốc tế|Hiến chương Liên Hợp Quốc/i,
    preferredSourceTopicSlugs: [
      'toan-cau-hoa-the-gioi-duong-dai',
      'chien-tranh-lanh-phi-thuc-dan-hoa',
    ],
  },
  {
    slug: 'cach-mang-khkt-ky-nguyen-so',
    parentSlug: 'the-gioi-hien-dai',
    title: 'Cách mạng Khoa học – Kỹ thuật & Kỷ nguyên số',
    eyebrow: '1945 – 2025',
    description:
      'Điện tử, máy tính, Internet, công nghệ sinh học, di truyền và trí tuệ nhân tạo.',
    displayOrder: 161,
    minYear: 1945,
    maxYear: 2025,
    targetNodes: 25,
    matchPattern:
      /máy tính|Internet|trí tuệ nhân tạo|\bAI\b|vi mạch|bán dẫn|transistor|điện thoại|mạng xã hội|kỹ thuật số|chuyển đổi số|DNA|gen|sinh học phân tử|robot|laser|World Wide Web|WWW|cách mạng khoa học.?kỹ thuật|công nghiệp 4\.0/i,
    preferredSourceTopicSlugs: [
      'toan-cau-hoa-the-gioi-duong-dai',
      'chien-tranh-lanh-phi-thuc-dan-hoa',
    ],
  },
  {
    slug: 'chinh-phuc-vu-tru-khong-gian',
    parentSlug: 'the-gioi-hien-dai',
    title: 'Chinh phục vũ trụ & Thám hiểm không gian',
    eyebrow: '1957 – 2025',
    description:
      'Sputnik, Yuri Gagarin, Apollo 11, trạm vũ trụ ISS và các sứ mệnh thám hiểm hành tinh.',
    displayOrder: 162,
    minYear: 1950,
    maxYear: 2025,
    targetNodes: 20,
    matchPattern:
      /vũ trụ|không gian|Sputnik|Gagarin|Apollo|Mặt Trăng|NASA|\bISS\b|vệ tinh|Sao Hỏa|tàu con thoi|phi hành gia/i,
    preferredSourceTopicSlugs: [
      'chien-tranh-lanh-phi-thuc-dan-hoa',
      'toan-cau-hoa-the-gioi-duong-dai',
    ],
  },
];

export function resolveRelocationTargetSlug(
  sourceSlug: string,
  node: { readonly title: string; readonly year: number | null },
): string | null {
  const { title, year } = node;

  switch (sourceSlug) {
    case 'van-minh-luong-ha-can-dong':
      if (
        /Ba Tư|Persia|Achaemenid|Cyrus|Darius|Phoenicia|Israel|Do Thái|Hittite|Canaan|Carthage/i.test(
          title,
        )
      ) {
        return 'can-dong-ba-tu-co-dai';
      }
      return null;

    case 'van-minh-an-do-co-trung-dai':
      return year !== null && year >= 550 ? 'an-do-trung-dai' : null;

    case 'van-minh-trung-hoa-co-trung-dai':
      return year !== null && year >= 589 ? 'trung-quoc-trung-dai' : null;

    case 'van-minh-chau-my-co-dai':
      if (
        (year !== null && year >= 900) ||
        /Aztec|Inca|Toltec|Machu Picchu|Tenochtitlan/i.test(title)
      ) {
        return 'chau-my-truoc-columbus';
      }
      return null;

    case 'the-gioi-a-rap-hoi-giao':
      if (
        (year !== null && year >= 1300) ||
        /Thập tự chinh|Crusade|Saladin|Ottoman|Constantinople|Mehmed|Suleiman/i.test(
          title,
        )
      ) {
        return 'thap-tu-chinh-de-che-ottoman';
      }
      return null;

    case 'giao-luu-dong-tay-a-au-trung-dai':
      if (
        /Mông Cổ|Mongol|Thành Cát Tư Hãn|Genghis|Hốt Tất Liệt|Kublai|Hãn quốc/i.test(
          title,
        )
      ) {
        return 'de-quoc-mong-co-han-quoc';
      }
      if (
        /Nhật Bản|Samurai|Mạc phủ|Heian|Shogun|Triều Tiên|Cao Ly|Goryeo|Joseon/i.test(
          title,
        )
      ) {
        return 'nhat-ban-trieu-tien-trung-dai';
      }
      if (
        /Đông Nam Á|Khmer|Angkor|Pagan|Srivijaya|Majapahit|Ayutthaya|Malacca/i.test(
          title,
        )
      ) {
        return 'dong-nam-a-trung-dai';
      }
      return null;

    case 'the-chien-thu-nhat-giua-hai-cuoc-chien':
      if (
        /Cách mạng Nga|Cách mạng tháng Mười|Cách mạng tháng Hai|Lenin|Lê-nin|Bolshevik|Liên Xô|Stalin/i.test(
          title,
        )
      ) {
        return 'cach-mang-nga-hinh-thanh-lien-xo';
      }
      if (year !== null && year >= 1919) {
        return 'the-gioi-giua-hai-cuoc-chien-1919-1939';
      }
      return null;

    case 'cach-mang-tu-san-dan-toc':
      if (
        /Cách mạng Anh|Cromwell|Cách mạng Vinh quang|Charles I/i.test(title)
      ) {
        return 'cach-mang-anh-quan-chu-lap-hien';
      }
      if (
        /Hoa Kỳ|13 thuộc địa|Washington|Lincoln|Nội chiến Mỹ|Độc lập Mỹ/i.test(
          title,
        )
      ) {
        return 'hinh-thanh-phat-trien-hoa-ky';
      }
      if (
        /Mỹ Latinh|Haiti|Bolívar|Bolivar|San Martín|Mexico|Brazil/i.test(title)
      ) {
        return 'my-latinh-gianh-doc-lap';
      }
      return null;

    case 'toan-cau-hoa-the-gioi-duong-dai':
    case 'chien-tranh-lanh-phi-thuc-dan-hoa':
      if (
        /Sputnik|Gagarin|Apollo|Mặt Trăng|NASA|\bISS\b|vũ trụ|không gian/i.test(
          title,
        )
      ) {
        return 'chinh-phuc-vu-tru-khong-gian';
      }
      return null;

    default:
      return null;
  }
}
