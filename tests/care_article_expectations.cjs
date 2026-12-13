const assert=require('node:assert/strict');

// These same factual/qualification assertions run on the candidate text and
// on the article rendered in Chrome, so a wording mismatch fails early.
const required=Object.freeze([
 '262／269（97.40%）','29／68（42.65%）','8,899','72.2%','13.2%','53.8%',
 '無回答が2.8%でした','同じ施設を追った結果か分かりません',
 '319から282に減ったため','21.32%から24.11%','2024年度も2025年度も68施設','263施設を282施設で割った',
 '購入する施設の割合ではありません',
 '表には入らない施設が2024年度は3施設、2025年度は61施設',
 '表に入らなかった施設で音声入力ソフトを導入したかは分かりません',
 '68施設のうち21施設（30.88%）、2025年度は68施設のうち29施設（42.65%）',
 '現在も使うと答えたのは3,766（99.0%）、現在は使わないと答えたのは10、無回答は27',
 '日常利用の頻度ではありません',
]);
function checkCareArticle(text){
 for(const phrase of required) assert(text.includes(phrase),phrase);
 assert(!text.includes('ただし、同じ施設を追跡した結果ではありません。'));
}
module.exports={checkCareArticle,required};
