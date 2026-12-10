// =========================================================================
// إعدادات متجر Appora Store
// =========================================================================
const STORE_CONFIG = {
  storeName: "Appora Store",
  storeDomain: "appora-store.github.io",
  tagline: "متجر التطبيقات والبرمجيات الرسمية — سريع، مباشر، ومفتوح المصدر",
  
  // المصدر الرسمي للتطبيقات (كل مستودع بداخله يُعامل كتطبيق)
  sourceOwner: "amen-apps",
  sourceUrl: "https://github.com/amen-apps",
  
  // مستودعات مستثناة من الظهور كتطبيقات (اختياري)
  excludedRepos: [".github", "amen-apps.github.io"],
  
  // الحد الأقصى للتطبيقات المجلوبة في الصفحة
  perPage: 100
};
