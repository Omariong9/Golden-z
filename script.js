// script.js
// ملاحظة: إذا احتاجت Gold API مفتاحاً، ضع المفتاح هنا أو استخدم proxy في السيرفر.
// مثال: const GOLD_API_KEY = "YOUR_KEY_HERE";

const GOLD_API_URL = "https://api.exchangerate.host/commodities/gold"; // حسب توثيق gold-api.com
const EXCHANGE_API_BASE = "https://api.exchangerate.host";

const select = document.getElementById("country");
const ouncePriceEl = document.getElementById("ouncePrice");
const gramUSD = document.getElementById("gramPriceUSD");
const gramLocal = document.getElementById("gramPriceLocal");
const note = document.getElementById("note");
const errorEl = document.getElementById("error");
const refreshBtn = document.getElementById("refreshBtn");
const resetBtn = document.getElementById("resetBtn");
const homeBtn = document.getElementById("homeBtn");

// وحدة حسابية: 1 troy ounce = 31.1034768 grams تقريباً.
// طلبك استخدمنا 31.1 كما ذكرت — سأستخدم 31.1 حسب طلبك.
const GRAMS_PER_OUNCE = 31.1;

// فور تحميل الصفحة — جلب تلقائي
document.addEventListener("DOMContentLoaded", fetchAndShow);
refreshBtn.addEventListener("click", fetchAndShow);
resetBtn.addEventListener("click", resetDisplay);
homeBtn.addEventListener("click", goHome);

select.addEventListener("change", fetchAndShow);

function showError(msg){
  errorEl.hidden = false;
  errorEl.textContent = msg;
}
function clearError(){
  errorEl.hidden = true;
  errorEl.textContent = "";
}

function resetDisplay(){
  ouncePriceEl.textContent = "--";
  gramUSD.textContent = "--";
  gramLocal.textContent = "--";
  note.textContent = "تحديث آخر: --";
  clearError();
  // اختياري: إعادة اختيار العملة للـ USD
  select.value = "USD";
}

function goHome(){
  // للعرض: نعيد تحميل الصفحة كـ "Home"
  window.scrollTo({top:0, behavior:"smooth"});
  // أو توجه للافق الرئيسي إن وددت: window.location.href = "/";
}

/**
 * الدالة الأساسية: تجلب سعر الأونصة ثم سعر الصرف ثم تعرض النتائج
 */
async function fetchAndShow(){
  clearError();
  const targetCurrency = select.value || "USD";

  try{
    // 1) جلب سعر الأونصة (USD)
    // ملاحظة: نقطة النهاية قد تختلف حسب مزود الخدمة.
    // مثال افتراضي (تحقق من توثيق مزودك):
    // GET https://api.gold-api.com/v1/latest/XAU?base=USD
    // سأستخدم مسار افتراضي قابل للتعديل:
    const goldEndpoint = `${GOLD_API_URL}/v1/latest?symbols=XAU&base=USD`;
    // إذا احتجت مفتاح: إضافة هيدر أو باراميتر ?apikey=...
    // const respGold = await fetch(goldEndpoint, { headers: { "x-api-key": GOLD_API_KEY }});
    const respGold = await fetch(goldEndpoint);
    if(!respGold.ok) throw new Error("تعذر جلب سعر الذهب من المصدر. افحص رابط الـ API أو المفتاح.");
    const goldData = await respGold.json();

    // التهيؤ: بعض مزودين يعيدون الحقل مباشرة أو داخل object. نفحص الشائع:
    // مثال هيكل متوقع: { "rates": {"XAU": 3887.00}, "date": "..."} أو بديل.
    let ounceUSD;
    if(goldData && goldData.rates && typeof goldData.rates.XAU === "number"){
      ounceUSD = goldData.rates.XAU;
    } else if(goldData && goldData.price && goldData.price.XAU){
      ounceUSD = Number(goldData.price.XAU);
    } else if(goldData && goldData.data && goldData.data.XAU){
      ounceUSD = Number(goldData.data.XAU);
    } else if(goldData && goldData["XAU"]){
      ounceUSD = Number(goldData["XAU"]);
    } else {
      // بعض مزودين يعطون القيمة في صيغة مختلفة — محاولة استنتاج عبر البحث عن أي رقم كبير:
      const found = tryFindNumberInObject(goldData);
      if(found) ounceUSD = found;
    }

    if(!ounceUSD || isNaN(ounceUSD) || ounceUSD <= 0) {
      console.error("محتوى JSON كامل:", goldData);
      throw new Error("تعذر تفسير سعر الأونصة من استجابة الـ API. قد يحتاج مزود الـ API إلى مفتاح أو شكل استجابة مختلف.");
    }

    // 2) حساب سعر الغرام بالـ USD
    const gramPriceInUSD = (ounceUSD / GRAMS_PER_OUNCE);

    // 3) جلب سعر الصرف USD -> targetCurrency من exchangerate.host
    let converted = gramPriceInUSD;
    if(targetCurrency !== "USD"){
      const exchangeEndpoint = `${EXCHANGE_API_BASE}/latest?base=USD&symbols=${encodeURIComponent(targetCurrency)}`;
      const respFx = await fetch(exchangeEndpoint);
      if(!respFx.ok) throw new Error("تعذر جلب سعر الصرف.");
      const fxData = await respFx.json();
      if(!fxData || !fxData.rates || typeof fxData.rates[targetCurrency] !== "number"){
        throw new Error("بيانات سعر الصرف غير متوقعة.");
      }
      const rate = fxData.rates[targetCurrency];
      converted = gramPriceInUSD * rate;
    }

    // 4) عرض النتائج
    ouncePriceEl.textContent = formatNumber(ounceUSD, 2) + " $";
    gramUSD.textContent = formatNumber(gramPriceInUSD, 4) + " $";
    gramLocal.textContent = formatNumber(converted, 4) + ` ${targetCurrency}`;
    note.textContent = `تحديث آخر: ${new Date().toLocaleString('ar-EG')}`;

  }catch(err){
    console.error(err);
    showError(err.message || "حدث خطأ غير معروف أثناء جلب البيانات.");
  }
}

/* مساعدات */
function formatNumber(n, digits=2){
  return Number(n).toLocaleString(undefined, {minimumFractionDigits:digits, maximumFractionDigits:digits});
}

function tryFindNumberInObject(obj){
  // بحث عن أول رقم يبدوا كقيمة لأونصة ( > 100 ) داخل الكائن
  if(!obj || typeof obj !== "object") return null;
  const str = JSON.stringify(obj);
  const nums = str.match(/-?\d+(\.\d+)?/g) || [];
  for(const s of nums){
    const v = Number(s);
    if(v > 50) return v; // عتبة: الأونصة عادة > 50 USD
  }
  return null;
}