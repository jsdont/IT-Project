// The local showcase has its own storage. Live mode reads only the Django API.
const texts = {
  "1-en": [
    "At first light Aru stopped where the road climbed out of the hollow. Beyond the ridge the steppe still looked blue, as if the night had fallen there like water.\n\nShe laid her grandfather’s notebook against the gatepost and drew the line of the farthest hill. Three little marks would stand for the poplars by the well.",
    "A lark rose out of the wormwood. Aru heard it long before she could find it in the sky. The wind shook the dry stems and brought the smell of last summer up from the earth.\n\nOn the next page her grandfather had drawn the same hill. Where she saw three poplars, he had drawn only two.",
    "By noon the road had turned white. A shepherd coming back from the well stopped to look at the two drawings. He put his finger on the smallest tree.\n\n“I planted that one the year you were born,” he said. Aru closed the notebook. On the way home she took the longer path, past the well."
  ],
  "1-ru": [
    "На рассвете Ару остановилась там, где дорога поднималась из низины. За гребнем степь ещё синела, будто ночь разлилась по траве водой.\n\nАру прислонила дедову тетрадь к столбу и нарисовала дальний холм. Тремя короткими штрихами она обозначила тополя у колодца.",
    "Из полыни взлетел жаворонок. Ару услышала его задолго до того, как разглядела в небе. Ветер качнул сухие стебли, и от земли поднялся запах прошлого лета.\n\nНа соседней странице дед нарисовал тот же холм. Там, где она видела три тополя, у него стояли только два.",
    "К полудню дорога побелела. Пастух, возвращавшийся от колодца, остановился взглянуть на рисунки. Он указал на самое маленькое дерево.\n\n«Его я посадил в год, когда ты родилась», — сказал он. Ару закрыла тетрадь. Домой она пошла длинной дорогой, мимо колодца."
  ],
  "2-ru": [
    "Когда в ауле гасли окна, Мира выходила на крыльцо считать звёзды. В тот вечер над крышей старой мельницы одной звезды не хватало.\n\nУ ручья мерцал огонёк. Мира накинула платок и спустилась к воде.",
    "В камышах качалась жестяная кружка. Внутри дрожала крохотная точка света. «Ты упала?» — спросила Мира.\n\nНа другом берегу вздохнула сова. Мира зачерпнула в кружку воды и подняла её выше камышей.",
    "Над мельницей снова блеснула звезда. Она всегда была на месте, просто её закрывала ветка, пригнувшаяся над крыльцом.\n\nМира оставила кружку у ручья. Теперь у их аула было два неба: одно над крышами и другое у самой земли."
  ],
  "2-kk": [
    "Ауылдың терезелеріндегі жарық сөнгенде, Мира жұлдыз санауға шығатын. Сол түні ескі диірменнің төбесінен бір жұлдыз көрінбеді.\n\nБұлақтың жанынан әлсіз жарық жылт етті. Мира иығына шәлі жауып, суға қарай түсті.",
    "Қамыстың арасында қаңылтыр кесе тербеліп тұр екен. Ішіндегі титтей сәуле дірілдейді. «Аспаннан түсіп кеттің бе?» — деп сұрады Мира.\n\nАрғы жағадан үкінің «уһ» дегені естілді. Мира кесеге су құйып, оны қамыстан жоғары көтерді.",
    "Диірменнің үстінде жұлдыз қайта көрінді. Ол орнында екен, есік алдындағы иілген бұтақ қана оны тасалапты.\n\nМира кесені бұлақтың қасына қалдырды. Енді ауылдың екі аспаны бар: бірі үйлердің төбесінде, екіншісі жерге таяу."
  ]
};
async function fixture(name) {
  const response = await fetch(new URL("../../mocks/" + name + ".json", import.meta.url));
  if (!response.ok) throw new Error("The local demo data could not be loaded.");
  return response.json();
}
export async function passwordDigest(salt, password) {
  const bytes = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", bytes.encode(password), "PBKDF2", false, ["deriveBits"]);
  const hash = await crypto.subtle.deriveBits({name:"PBKDF2", salt:bytes.encode(salt), iterations:100000, hash:"SHA-256"}, key, 256);
  return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2,"0")).join("");
}
export async function createSeed() {
  const [languages, genres, first, second] = await Promise.all(["GET__languages","GET__genres","GET__books__1","GET__books__2"].map(fixture));
  const users = await Promise.all(["Aru","Dana","Timur","A. Nurlan","S. Bekova"].map(async (name,index) => {
    const role = index < 3 ? "reader" : "author";
    const number = index < 3 ? index + 1 : index - 2;
    const salt = crypto.randomUUID();
    return {id:index+2, email:role+number+"@demo.local", display_name:name, role, pen_name:name, bio:"",
      salt, hash:await passwordDigest(salt,"demo12345")};
  }));
  const books = [first,second].map((book,i) => ({
    ...book, cover_url:new URL("../../assets/" + (i === 0 ? "steppe" : "aul") + "-cover.webp", import.meta.url).href,
    editions:book.editions.map(edition=>({...edition, segments:texts[book.id+"-"+edition.language].map((text,index)=>({
      key:"B"+book.id+"-S"+(index+1), order:index+1, text
    }))})),
    rights_declared:true, rights_note:"Original text prepared for the project demo.",
    updated_at:"2026-11-01T09:00:00Z",published_at:i ? "2026-10-30T09:00:00Z":"2026-11-01T09:00:00Z"
  }));
  return {languages,genres,users,books,sessions:{},orders:[],requests:[3,4,6].map(user=>({user,book:1,language:"kk"})),progress:{},settings:{}};
}
