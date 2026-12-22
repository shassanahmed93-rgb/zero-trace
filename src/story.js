// All text. [speaker, line, mood?]. Roman Urdu.
export const CAST = {
  ayan:  { name: 'AYAN "GHOST" KHAN', color: '#3dffa2', img: 'ayan2' },
  zara:  { name: 'ZARA KHAN', color: '#45e6e0', img: 'zara', holo: true },
  vex:   { name: 'VEX', color: '#b06bff', img: 'vex' },
  mira:  { name: 'MIRA "PIXEL" AHMED', color: '#ff8be0', img: 'mira' },
  kabir: { name: 'KABIR "KERNEL" SHAH', color: '#63f08a', img: 'kabir' },
  razor: { name: 'REHAN "RAZOR"', color: '#ffc531', img: 'razor' },
  sara:  { name: 'SARA MALIK, CYBER CRIME', color: '#6fb1ff', img: null },
  unknown: { name: 'UNKNOWN', color: '#b06bff', img: null },
  sys:   { name: 'SYSTEM', color: '#9fb0c8', img: null },
};
export const OPENING = [
  ['sys', 'Raat 2:14. Barish. ZARA_FINAL.enc khul rahi hai...'],
  ['zara', 'Ayan, ye file mat kholna. Woh tumhe dhoondh rahe hain.'],
  ['unknown', 'Bohat dair ho gayi, Ghost.'],
  ['ayan', 'Tum kon ho? Meri behen kahan hai?'],
  ['vex', 'Ek mission kar do. Jawab khud mil jayega.'],
];
export const HIDEOUT = {
  mira: [
    ['mira', 'Aha, naya larka! Main Mira. Log mujhe Pixel kehte hain, aur sab kuch bata bhi dete hain.'],
    ['ayan', 'Log tumhe apne raaz kyun batate hain?'],
    ['mira', 'Kyunke main poochhti nahi, sunti hoon. Bank me phanso to H dabana, ek hint meri taraf se.'],
  ],
  kabir: [
    ['kabir', 'Kabir. Drone, camera, smart lock, jo cheez on hoti hai woh meri dost hai.'],
    ['ayan', 'Sarak par jo laal drones ghoom rahe hain, woh bhi?'],
    ['kabir', 'Woh Cyber Crime ke hain. Laal ghere se bacho, ya SPACE daba kar Ghost Mode me nikal jao.'],
  ],
  razor: [
    ['razor', 'To ye hai Zara ka chhota bhai? Main samjha koi hacker aa raha hai.'],
    ['ayan', 'Tum Zara ko jaante the?'],
    ['razor', 'University me milna. Packet race. Jeet gaye to shayad yaad aa jaye.'],
  ],
  vex: [
    ['vex', 'Baitho, Ghost. Sheher so raha hai, system nahi.'],
    ['ayan', 'Zara kahan hai?'],
    ['vex', 'Us ki file teen taalon ke peeche hai. Hospital, bank, university. Har jagah se ek Key Shard lao.'],
    ['ayan', 'Aur phir mujhe sach milega?'],
    ['vex', 'Phir tumhe woh milega jis ke tum layak ho. Hospital se shuru karo.'],
  ],
};
export const LEVELS = [
  { id: 'hospital', n: 1, title: 'CITY HOSPITAL', hack: 'route', guide: 'kabir', stop: 'hospital',
    brief: [['kabir', 'Hospital ka server akela nahi hai. ICU usi line par chalta hai, us ko haath mat lagana.'], ['kabir', 'Tiles ghuma kar signal ko server tak pohnchao. Bas itna.']],
    dilemma: [['vex', 'Shard mil gaya. Ab backup system ki chaabi mere hawale karo. Koi sawal nahi.'], ['ayan', 'Us system par mareez zinda hain...']],
    obey: { t: 'Vex ka order maano', d: 'Backup ki chaabi de do. Rs 50,000 aur circle me naam.', money: 50000,
      after: [['vex', 'Achha. Tum sawal kam poochhte ho.'], ['sys', 'City Hospital: aaj raat tamam records band. Mareez doosre hospital bheje ja rahe hain.']] },
    save: { t: 'Chupke se bachao', d: 'Naqli chaabi bhejo, asli evidence apne paas rakho.', money: 0,
      after: [['sys', 'Naqli chaabi bhej di gayi. Hospital ka backup mehfooz hai.'], ['zara', 'Ayan, agar tum ye sun rahe ho: chaabiyan alag alag nahi hain. Unhe jorna mat.']] } },
  { id: 'bank', n: 2, title: 'NOVA BANK', hack: 'cipher', guide: 'mira', stop: 'bank',
    brief: [['mira', 'Vault ka code chaar nishaan ka hai. Har koshish ke baad system khud bata deta hai kitna sahi tha.'], ['mira', 'Hara matlab sahi jagah, peela matlab nishaan hai magar jagah ghalat. Jaldi mat karna!']],
    dilemma: [['vex', 'Doosra shard. Ab chhote khaatay freeze karo. Log shor machayenge, bank jhuk jayega.'], ['ayan', 'Chhote khaatay? Ye to rickshaw walon aur dukandaron ke paise hain.']],
    obey: { t: 'Khaatay freeze karo', d: 'Vex khush, jeb bhari. Rs 1,20,000.', money: 120000,
      after: [['vex', 'Dekha? Khauf sab se sasta password hai.'], ['sys', 'Nova Bank ke bahar lambi qatar. Chai wale Salim ka khaata bhi band hai.']] },
    save: { t: 'Logon ke paise bachao', d: 'Freeze order rok do, Vex ka transfer log copy karo.', money: 0,
      after: [['sys', 'Freeze order mansookh. Transfer log evidence me save.'], ['mira', 'Main ne kuch nahi dekha. Aur haan... shukriya. Meri ammi ka khaata bhi wahin hai.']] } },
  { id: 'university', n: 3, title: 'NOVA UNIVERSITY', hack: 'race', guide: 'razor', stop: 'university',
    brief: [['razor', 'Aa gaye? Is network par Zara ki lab ke packets ab bhi ghoom rahe hain.'], ['razor', 'Pehle 8 packets jo pakre, shard us ka. Rona mat.']],
    dilemma: [['vex', 'Teesra shard. Zara ki lab ke saare logs mita do. Purani cheezein sirf dard deti hain.'], ['ayan', 'In logs me Zara ki aakhri raat hai.']],
    obey: { t: 'Logs mita do', d: 'Vex ka bharosa pakka. Rs 2,00,000.', money: 200000,
      after: [['vex', 'Ab tum hum me se ho.'], ['sys', '312 files deleted. Ek file baaki reh gayi: MASTER_KEY.txt']] },
    save: { t: 'Logs copy kar lo', d: 'Vex ko khaali folder dikhao, asal logs chhupa lo.', money: 0,
      after: [['zara', 'Hospital, bank, university, sab ek hi system se jure hain. Teeno shards us ki chaabi hain.'], ['razor', 'Vex ko pata chala to tum gaye. Main ne kuch nahi dekha, Ghost. Is baar.']] } },
];
export const FINALE = [
  ['sara', 'Ayan Khan. Ye line mehfooz hai, meri baat suno.'],
  ['ayan', 'Officer Malik? Aap mujhe pakarne aayi hain?'],
  ['sara', 'Tum jis ke liye kaam kar rahe ho, woh tumhe bhi istemal kar raha hai.'],
  ['vex', 'Teen shards, Ghost. Baara baaki hain. Sheher tumhara intezar kar raha hai.'],
];
export const BUSTED = [['sara', 'Cyber Crime! Bike roko, Ghost. Is baar chhor rahi hoon, agli baar nahi.']];
export const MAP15 = ['Hospital','Bank','University','Airport','CCTV','Crypto','Railway','Smart Home','Power Grid','Deepfake Election','Museum','Port','Corporate','Drone','AI Data Center'];
