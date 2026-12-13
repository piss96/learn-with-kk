import type { Language, MemoryItem } from '../types/app';

export interface SeedConcept {
  topicKeywords: string[];
  termEn: string;
  defEn: string;
  termVi: string;
  defVi: string;
  category: MemoryItem['category'];
}

export const KNOWLEDGE_SEEDS: SeedConcept[] = [
  // AI & ML
  {
    topicKeywords: ['ai', 'artificial intelligence', 'ml', 'machine learning', 'trí tuệ nhân tạo', 'học máy', 'neural'],
    termEn: 'Gradient Descent',
    defEn: 'An iterative optimization algorithm that minimizes a model loss function by updating parameters opposite to the gradient direction.',
    termVi: 'Hạ độ dốc (Gradient Descent)',
    defVi: 'Thuật toán tối ưu lặp giúp cực tiểu hóa hàm mất mát bằng cách cập nhật tham số ngược chiều đạo hàm.',
    category: 'concept',
  },
  {
    topicKeywords: ['ai', 'artificial intelligence', 'ml', 'machine learning', 'trí tuệ nhân tạo', 'học máy', 'transformer'],
    termEn: 'Self-Attention Mechanism',
    defEn: 'Core layer in Transformers computing relevance weights between all tokens in a sequence via Query, Key, and Value matrices.',
    termVi: 'Cơ chế Tự chú ý (Self-Attention)',
    defVi: 'Thành phần cốt lõi của kiến trúc Transformer tính trọng số liên kết giữa mọi từ trong chuỗi qua ma trận Query, Key, Value.',
    category: 'formula',
  },
  {
    topicKeywords: ['ai', 'ml', 'machine learning', 'trí tuệ nhân tạo', 'học máy', 'overfitting'],
    termEn: 'Bias–Variance Tradeoff',
    defEn: 'Balancing underfitting (high bias from overly simple models) against overfitting (high variance from memorizing training noise).',
    termVi: 'Đánh đổi Độ chệch – Phương sai',
    defVi: 'Sự cân bằng giữa mô hình quá đơn giản (underfitting) và mô hình học vẹt nhiễu dữ liệu huấn luyện (overfitting).',
    category: 'concept',
  },
  {
    topicKeywords: ['ai', 'webgpu', 'local', 'llm', 'trí tuệ nhân tạo'],
    termEn: 'Model Quantization (4-bit)',
    defEn: 'Compressing neural network weights from 16/32-bit floats to 4-bit integers so LLMs run smoothly inside a personal computer or browser.',
    termVi: 'Lượng tử hóa Mô hình (4-bit)',
    defVi: 'Kỹ thuật nén trọng số mạng nơ-ron từ 16/32-bit xuống số nguyên 4-bit để mô hình ngôn ngữ chạy mượt ngay trên trình duyệt cá nhân.',
    category: 'fact',
  },
  // Web & Coding
  {
    topicKeywords: ['web', 'code', 'coding', 'programming', 'lập trình', 'javascript', 'react', 'typescript'],
    termEn: 'Event Loop & Microtasks',
    defEn: 'JavaScript concurrency model where resolved Promises execute in the microtask queue before the next macrotask or render frame.',
    termVi: 'Vòng lặp Sự kiện (Event Loop)',
    defVi: 'Cơ chế bất đồng bộ trong JavaScript, ưu tiên thực thi hàng đợi Microtask (Promise) trước Macrotask và khung hình vẽ tiếp theo.',
    category: 'concept',
  },
  {
    topicKeywords: ['web', 'code', 'coding', 'programming', 'lập trình', 'algorithm', 'data'],
    termEn: 'Big-O Time Complexity',
    defEn: 'Mathematical notation describing how runtime scales with input size n, such as O(1) hash lookup vs O(n log n) merge sort.',
    termVi: 'Độ phức tạp Thời gian Big-O',
    defVi: 'Ký hiệu đo tốc độ tăng thời gian chạy theo kích thước đầu vào n, ví dụ tra bảng băm O(1) so với sắp xếp trộn O(n log n).',
    category: 'formula',
  },
  {
    topicKeywords: ['web', 'code', 'coding', 'lập trình', 'http', 'api'],
    termEn: 'Idempotent HTTP Methods',
    defEn: 'Requests like GET, PUT, and DELETE produce the same server state whether executed once or repeated multiple times.',
    termVi: 'Phương thức HTTP Lũy đẳng',
    defVi: 'Các yêu cầu như GET, PUT, DELETE giữ nguyên trạng thái máy chủ dù được gọi một lần hay lặp lại nhiều lần.',
    category: 'fact',
  },
  // Mathematics
  {
    topicKeywords: ['math', 'linear algebra', 'calculus', 'toán', 'đại số', 'giải tích'],
    termEn: 'Eigenvalues & Eigenvectors',
    defEn: 'Non-zero vectors v that only scale by a scalar factor lambda under a linear transformation A: A·v = lambda·v.',
    termVi: 'Trị riêng & Vectơ riêng',
    defVi: 'Vectơ khác không v chỉ thay đổi độ dài theo hệ số lambda qua phép biến đổi tuyến tính A: A·v = lambda·v.',
    category: 'formula',
  },
  {
    topicKeywords: ['math', 'calculus', 'toán', 'đại số', 'statistics', 'thống kê', 'data'],
    termEn: 'Bayes Theorem',
    defEn: 'Updates the probability of a hypothesis H given new evidence E: P(H|E) = P(E|H)·P(H) / P(E).',
    termVi: 'Định lý Bayes',
    defVi: 'Công thức cập nhật xác suất giả thuyết H khi có bằng chứng mới E: P(H|E) = P(E|H)·P(H) / P(E).',
    category: 'formula',
  },
  // Physics & Space
  {
    topicKeywords: ['physics', 'astrophysics', 'quantum', 'vật lý', 'thiên văn', 'lượng tử', 'space'],
    termEn: 'Wave–Particle Duality',
    defEn: 'Quantum entities like photons and electrons exhibit both wave interference patterns and discrete particle impacts.',
    termVi: 'Lưỡng tính Sóng – Hạt',
    defVi: 'Các thực thể lượng tử như photon và electron vừa thể hiện tính giao thoa của sóng vừa có tính gián đoạn của hạt.',
    category: 'concept',
  },
  {
    topicKeywords: ['physics', 'astrophysics', 'vật lý', 'thiên văn', 'entropy'],
    termEn: 'Second Law of Thermodynamics',
    defEn: 'In any isolated system, total entropy never decreases over time, defining the natural arrow of heat flow.',
    termVi: 'Định luật II Nhiệt động lực học',
    defVi: 'Trong một hệ cô lập, tổng entropy không bao giờ giảm theo thời gian, xác định chiều truyền nhiệt tự nhiên.',
    category: 'fact',
  },
  // Biology & Chemistry
  {
    topicKeywords: ['biology', 'chemistry', 'sinh học', 'hóa học', 'cell', 'dna'],
    termEn: 'ATP & Cellular Respiration',
    defEn: 'Mitochondria convert biochemical energy from glucose and oxygen into Adenosine Triphosphate (ATP) to power cellular work.',
    termVi: 'ATP & Hô hấp Tế bào',
    defVi: 'Ti thể chuyển hóa năng lượng từ glucose và oxy thành phân tử ATP — đồng tiền năng lượng của mọi tế bào sống.',
    category: 'concept',
  },
  {
    topicKeywords: ['biology', 'chemistry', 'sinh học', 'hóa học'],
    termEn: 'Le Chatelier Principle',
    defEn: 'When a chemical system at equilibrium experiences changes in concentration, temperature, or pressure, it shifts to counteract the disturbance.',
    termVi: 'Nguyên lý chuyển dịch cân bằng Le Chatelier',
    defVi: 'Một hệ hóa học đang cân bằng khi chịu tác động nồng độ, nhiệt độ hay áp suất sẽ chuyển dịch theo chiều chống lại tác động đó.',
    category: 'concept',
  },
  // English & IELTS
  {
    topicKeywords: ['english', 'ielts', 'tiếng anh', 'language', 'ngôn ngữ', 'vocabulary', 'writing'],
    termEn: 'Cohesion & Lexical Resource',
    defEn: 'Using varied discourse markers, collocations, and precise academic vocabulary to link arguments naturally in IELTS Writing.',
    termVi: 'Tính mạch lạc & Vốn từ học thuật (IELTS)',
    defVi: 'Sử dụng linh hoạt từ nối, cụm từ cố định (collocations) và từ vựng học thuật chính xác để liên kết lập luận tự nhiên.',
    category: 'vocabulary',
  },
  {
    topicKeywords: ['english', 'ielts', 'tiếng anh', 'language', 'ngôn ngữ'],
    termEn: 'Inversion for Emphasis',
    defEn: 'Placing negative adverbs at the start of a clause (e.g., "Seldom have researchers observed...") to create formal rhetorical emphasis.',
    termVi: 'Đảo ngữ nhấn mạnh trong Tiếng Anh',
    defVi: 'Đặt trạng từ phủ định lên đầu câu (VD: "Seldom have researchers observed...") để tạo sắc thái trang trọng và nhấn mạnh.',
    category: 'example',
  },
  // History
  {
    topicKeywords: ['history', 'vietnam', 'world', 'lịch sử', 'việt nam', 'thế giới'],
    termEn: 'Battle of Bạch Đằng (1288)',
    defEn: 'Trần Hưng Đạo used tidal timing and iron-tipped wooden stakes beneath the Bạch Đằng River to defeat the Yuan naval fleet.',
    termVi: 'Chiến thắng Bạch Đằng (1288)',
    defVi: 'Hưng Đạo Vương Trần Quốc Tuấn lợi dụng thủy triều và bãi cọc gỗ bịt sắt trên sông Bạch Đằng đánh tan thủy quân Nguyên Mông.',
    category: 'fact',
  },
  {
    topicKeywords: ['history', 'world', 'lịch sử', 'thế giới', 'renaissance', 'industrial'],
    termEn: 'Printing Press Revolution (c. 1440)',
    defEn: 'Johannes Gutenberg movable-type press dramatically lowered book costs, accelerating literacy, the Renaissance, and the Scientific Revolution.',
    termVi: 'Cách mạng Máy in chữ rời (1440)',
    defVi: 'Phát minh máy in chữ rời của Gutenberg giúp phổ cập sách vở, thúc đẩy thời kỳ Phục hưng và Cách mạng Khoa học.',
    category: 'fact',
  },
  // Economics
  {
    topicKeywords: ['economics', 'finance', 'kinh tế', 'tài chính', 'business'],
    termEn: 'Opportunity Cost',
    defEn: 'The value of the next-best alternative forgone whenever scarce time, capital, or resources are allocated to a choice.',
    termVi: 'Chi phí Cơ hội (Opportunity Cost)',
    defVi: 'Giá trị của phương án tốt nhất tiếp theo bị bỏ qua khi lựa chọn phân bổ thời gian hoặc nguồn lực hữu hạn.',
    category: 'concept',
  },
  {
    topicKeywords: ['economics', 'finance', 'kinh tế', 'tài chính', 'compound'],
    termEn: 'Compound Growth & Rule of 72',
    defEn: 'Dividing 72 by the annual percentage return estimates how many years it takes for an investment to double.',
    termVi: 'Lãi kép & Quy tắc 72',
    defVi: 'Lấy 72 chia cho lãi suất phần trăm hằng năm giúp ước tính nhanh số năm để khoản đầu tư tăng gấp đôi.',
    category: 'formula',
  },
  // Design, Literature & Music
  {
    topicKeywords: ['design', 'ui', 'ux', 'art', 'thiết kế', 'nghệ thuật'],
    termEn: 'Fitts Law & Visual Hierarchy',
    defEn: 'Time required to click a target depends on distance and target size; primary actions need clear contrast, size, and accessible placement.',
    termVi: 'Định luật Fitts & Phân cấp Thị giác',
    defVi: 'Thời gian tương tác phụ thuộc khoảng cách và kích thước nút bấm; hành động chính cần tương phản rõ và dễ tiếp cận.',
    category: 'concept',
  },
  {
    topicKeywords: ['literature', 'writing', 'văn học', 'viết'],
    termEn: 'Show, Don’t Tell',
    defEn: 'Conveying emotion and character traits through sensory action and dialogue rather than flat exposition.',
    termVi: 'Tả qua hành động thay vì kể khô khan',
    defVi: 'Truyền tải cảm xúc và tính cách nhân vật bằng chi tiết giác quan và đối thoại sống động thay vì nhận xét trực tiếp.',
    category: 'example',
  },
  {
    topicKeywords: ['music', 'acoustics', 'nhạc lý', 'âm học'],
    termEn: 'Circle of Fifths & Harmonics',
    defEn: 'Geometric arrangement of the 12 chromatic pitches showing key signatures, chord progressions, and overtone consonance.',
    termVi: 'Vòng Quãng Năm (Circle of Fifths)',
    defVi: 'Sơ đồ sắp xếp 12 cao độ âm nhạc giúp xác định hóa biểu, vòng hòa thanh và mối quan hệ thuận tai giữa các giọng.',
    category: 'concept',
  },
];

export function getSeedConceptsForTopics(topics: string[], lang: Language): Array<{
  term: string;
  definition: string;
  category: MemoryItem['category'];
  topic: string;
}> {
  const joined = topics.join(' ').toLowerCase();
  const hasKeyword = (kw: string) => {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^a-zà-ỹ0-9])${escaped}($|[^a-zà-ỹ0-9])`, 'i').test(joined);
  };
  const matched = KNOWLEDGE_SEEDS.filter((s) => s.topicKeywords.some(hasKeyword));
  const pool = matched.length >= 3 ? matched : [...matched, ...KNOWLEDGE_SEEDS.slice(0, 6)];
  const primaryTopic = topics[0] || (lang === 'vi' ? 'Kiến thức tổng hợp' : 'General Knowledge');

  return pool.map((item) => ({
    term: lang === 'vi' ? item.termVi : item.termEn,
    definition: lang === 'vi' ? item.defVi : item.defEn,
    category: item.category,
    topic: primaryTopic,
  }));
}
