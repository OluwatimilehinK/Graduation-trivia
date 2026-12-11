import { MORE_QUESTIONS } from "./moreQuestions";

// Edit this list freely. Each question has 4 options; correctIndex is 0-3.
// More questions live in lib/moreQuestions.js and are added at the end.
export const QUESTIONS = [
  // ===== Maths / logic =====
  { q: "What is 12 × 12?", options: ["132", "144", "124", "154"], correctIndex: 1 },
  { q: "What is the square root of 81?", options: ["7", "8", "9", "11"], correctIndex: 2 },
  { q: "What is the value of π (pi) to two decimal places?", options: ["3.12", "3.14", "3.16", "3.41"], correctIndex: 1 },
  { q: "How many sides does a hexagon have?", options: ["5", "6", "7", "8"], correctIndex: 1 },
  { q: "What is 15% of 200?", options: ["15", "20", "30", "35"], correctIndex: 2 },
  { q: "What is the next prime number after 7?", options: ["9", "10", "11", "13"], correctIndex: 2 },
  { q: "The angles inside a triangle add up to...?", options: ["90°", "180°", "270°", "360°"], correctIndex: 1 },
  { q: "What number is 'X' in Roman numerals?", options: ["5", "10", "50", "100"], correctIndex: 1 },
  { q: "You have 3 apples and take away 2. How many apples do YOU have?", options: ["0", "1", "2", "3"], correctIndex: 2 },
  { q: "What does 'GPA' stand for?", options: ["General Progress Average", "Grade Point Average", "Graduate Performance Award", "Graded Pass Average"], correctIndex: 1 },

  // ===== Language / literature =====
  { q: "What is the plural of 'mouse'?", options: ["Mouses", "Mice", "Meese", "Mousen"], correctIndex: 1 },
  { q: "Which word means the same as 'happy'?", options: ["Sad", "Joyful", "Angry", "Tired"], correctIndex: 1 },
  { q: "Words that sound the same but mean different things are called...?", options: ["Synonyms", "Antonyms", "Homophones", "Acronyms"], correctIndex: 2 },
  { q: "How many letters are in the English alphabet?", options: ["24", "25", "26", "27"], correctIndex: 2 },
  { q: "Who was the first African to win the Nobel Prize in Literature?", options: ["Chinua Achebe", "Wole Soyinka", "Naguib Mahfouz", "Nadine Gordimer"], correctIndex: 1 },
  { q: "Who wrote the novel '1984'?", options: ["Aldous Huxley", "George Orwell", "Ray Bradbury", "H.G. Wells"], correctIndex: 1 },
  { q: "What is the main language spoken in Brazil?", options: ["Spanish", "Portuguese", "French", "English"], correctIndex: 1 },

  // ===== Geography =====
  { q: "Which planet is known as the Red Planet?", options: ["Venus", "Jupiter", "Mars", "Saturn"], correctIndex: 2 },
  { q: "What is the largest ocean on Earth?", options: ["Atlantic", "Indian", "Arctic", "Pacific"], correctIndex: 3 },
  { q: "How many continents are there?", options: ["5", "6", "7", "8"], correctIndex: 2 },
  { q: "What is the capital of Nigeria?", options: ["Lagos", "Abuja", "Kano", "Ibadan"], correctIndex: 1 },
  { q: "Which is the longest river in the world?", options: ["Amazon", "Nile", "Yangtze", "Mississippi"], correctIndex: 1 },
  { q: "What is the smallest country in the world?", options: ["Monaco", "San Marino", "Vatican City", "Liechtenstein"], correctIndex: 2 },
  { q: "Which African country has the largest population?", options: ["Egypt", "Ethiopia", "South Africa", "Nigeria"], correctIndex: 3 },
  { q: "Which ocean lies on the west coast of Africa?", options: ["Indian", "Atlantic", "Pacific", "Southern"], correctIndex: 1 },
  { q: "What is the capital of France?", options: ["Lyon", "Marseille", "Paris", "Nice"], correctIndex: 2 },
  { q: "What is the capital of Australia?", options: ["Sydney", "Melbourne", "Canberra", "Perth"], correctIndex: 2 },
  { q: "What is the capital of Japan?", options: ["Osaka", "Kyoto", "Tokyo", "Yokohama"], correctIndex: 2 },
  { q: "Which is the largest desert in the world?", options: ["Sahara", "Gobi", "Kalahari", "Antarctic"], correctIndex: 3 },
  { q: "Which country has the most time zones?", options: ["USA", "Russia", "China", "France"], correctIndex: 3 },
  { q: "Which country is shaped like a boot?", options: ["Greece", "Italy", "Spain", "Portugal"], correctIndex: 1 },
  { q: "Mount Kilimanjaro is in which country?", options: ["Kenya", "Uganda", "Tanzania", "Rwanda"], correctIndex: 2 },
  { q: "Which is the largest country by land area?", options: ["China", "USA", "Canada", "Russia"], correctIndex: 3 },
  { q: "What is the capital of Ghana?", options: ["Accra", "Kumasi", "Tamale", "Cape Coast"], correctIndex: 0 },
  { q: "Which African country is known as the 'Land of a Thousand Hills'?", options: ["Ethiopia", "Rwanda", "Burundi", "Uganda"], correctIndex: 1 },
  { q: "Which sea is the saltiest natural body of water?", options: ["Red Sea", "Mediterranean", "Dead Sea", "Caspian Sea"], correctIndex: 2 },

  // ===== Science =====
  { q: "Which gas do plants absorb from the atmosphere?", options: ["Oxygen", "Nitrogen", "Carbon Dioxide", "Hydrogen"], correctIndex: 2 },
  { q: "What is the chemical symbol for gold?", options: ["Go", "Gd", "Au", "Ag"], correctIndex: 2 },
  { q: "How many bones are in the adult human body?", options: ["186", "206", "226", "246"], correctIndex: 1 },
  { q: "What is the hardest natural substance on Earth?", options: ["Gold", "Iron", "Diamond", "Quartz"], correctIndex: 2 },
  { q: "What is the freezing point of water in Celsius?", options: ["0°C", "10°C", "32°C", "-10°C"], correctIndex: 0 },
  { q: "What is the boiling point of water in Celsius (at sea level)?", options: ["90°C", "100°C", "110°C", "212°C"], correctIndex: 1 },
  { q: "Which planet is the largest in our solar system?", options: ["Saturn", "Earth", "Jupiter", "Neptune"], correctIndex: 2 },
  { q: "How many planets are in our solar system?", options: ["7", "8", "9", "10"], correctIndex: 1 },
  { q: "What is H₂O more commonly known as?", options: ["Salt", "Water", "Oxygen", "Hydrogen peroxide"], correctIndex: 1 },
  { q: "What is the largest organ in the human body?", options: ["Liver", "Brain", "Heart", "Skin"], correctIndex: 3 },
  { q: "How many chambers are in the human heart?", options: ["2", "3", "4", "5"], correctIndex: 2 },
  { q: "What does DNA stand for?", options: ["Deoxyribonucleic acid", "Dual nuclear acid", "Deoxidized nucleic atom", "Direct natural acid"], correctIndex: 0 },
  { q: "What blood type is the universal donor?", options: ["A+", "B+", "AB-", "O-"], correctIndex: 3 },
  { q: "Which vitamin do we get from sunlight?", options: ["Vitamin A", "Vitamin C", "Vitamin D", "Vitamin K"], correctIndex: 2 },
  { q: "Which is the fastest land animal?", options: ["Lion", "Cheetah", "Horse", "Antelope"], correctIndex: 1 },
  { q: "What is the chemical symbol for sodium?", options: ["So", "Sd", "Na", "Sn"], correctIndex: 2 },
  { q: "Approximately how fast does light travel?", options: ["3,000 km/s", "30,000 km/s", "300,000 km/s", "3,000,000 km/s"], correctIndex: 2 },
  { q: "What does the 'pH' scale measure?", options: ["Pressure", "Acidity", "Heat", "Density"], correctIndex: 1 },

  // ===== Tech / computing =====
  { q: "Which of these is NOT a programming language?", options: ["Python", "Java", "HTML", "Ruby"], correctIndex: 2 },
  { q: "What does 'CPU' stand for?", options: ["Central Process Unit", "Computer Personal Unit", "Central Processing Unit", "Central Processor Utility"], correctIndex: 2 },
  { q: "Which company makes the iPhone?", options: ["Samsung", "Google", "Apple", "Microsoft"], correctIndex: 2 },
  { q: "What does 'WWW' stand for?", options: ["World Wide Web", "World Web Wide", "Wide World Web", "Web World Wide"], correctIndex: 0 },
  { q: "What does 'AI' stand for in tech?", options: ["Automated Interface", "Artificial Intelligence", "Advanced Internet", "Applied Information"], correctIndex: 1 },
  { q: "Who founded Microsoft?", options: ["Steve Jobs", "Bill Gates", "Mark Zuckerberg", "Elon Musk"], correctIndex: 1 },
  { q: "Who founded Facebook?", options: ["Jack Dorsey", "Mark Zuckerberg", "Elon Musk", "Larry Page"], correctIndex: 1 },
  { q: "What does 'USB' stand for?", options: ["Universal Serial Bus", "Unified System Bus", "Universal System Bridge", "Ultra Serial Buffer"], correctIndex: 0 },
  { q: "In what year was the first iPhone released?", options: ["2005", "2007", "2009", "2011"], correctIndex: 1 },
  { q: "Who created the Linux operating system?", options: ["Bill Gates", "Linus Torvalds", "Steve Wozniak", "Tim Berners-Lee"], correctIndex: 1 },
  { q: "Which company owns TikTok?", options: ["Tencent", "ByteDance", "Alibaba", "Baidu"], correctIndex: 1 },
  { q: "What does the 'S' in HTTPS stand for?", options: ["Service", "System", "Secure", "Standard"], correctIndex: 2 },
  { q: "Who is widely known as the father of modern computing?", options: ["Albert Einstein", "Alan Turing", "Isaac Newton", "Nikola Tesla"], correctIndex: 1 },
  { q: "Which company developed ChatGPT?", options: ["Google", "Microsoft", "OpenAI", "Meta"], correctIndex: 2 },
  { q: "Who invented the World Wide Web?", options: ["Bill Gates", "Tim Berners-Lee", "Steve Jobs", "Vint Cerf"], correctIndex: 1 },
  { q: "What does 'RAM' stand for?", options: ["Random Access Memory", "Read Active Memory", "Rapid Access Module", "Run All Memory"], correctIndex: 0 },
  { q: "Which company owns YouTube?", options: ["Apple", "Microsoft", "Google", "Amazon"], correctIndex: 2 },
  { q: "What language is primarily used to style web pages?", options: ["HTML", "JavaScript", "CSS", "Python"], correctIndex: 2 },

  // ===== History =====
  { q: "Which year did Nigeria gain independence?", options: ["1957", "1960", "1963", "1970"], correctIndex: 1 },
  { q: "Who was the first President of the United States?", options: ["Thomas Jefferson", "George Washington", "John Adams", "Abraham Lincoln"], correctIndex: 1 },
  { q: "In what year did humans first land on the moon?", options: ["1965", "1969", "1972", "1975"], correctIndex: 1 },
  { q: "In what year did World War II end?", options: ["1943", "1944", "1945", "1946"], correctIndex: 2 },
  { q: "Who discovered penicillin?", options: ["Marie Curie", "Louis Pasteur", "Alexander Fleming", "Joseph Lister"], correctIndex: 2 },
  { q: "Who invented the telephone?", options: ["Thomas Edison", "Alexander Graham Bell", "Nikola Tesla", "Guglielmo Marconi"], correctIndex: 1 },
  { q: "The Great Wall is in which country?", options: ["Japan", "China", "Korea", "Mongolia"], correctIndex: 1 },
  { q: "Who was the first Black president of South Africa?", options: ["Thabo Mbeki", "Jacob Zuma", "Nelson Mandela", "Cyril Ramaphosa"], correctIndex: 2 },
  { q: "The Berlin Wall fell in which year?", options: ["1985", "1989", "1991", "1995"], correctIndex: 1 },
  { q: "Cleopatra was the last active ruler of which kingdom?", options: ["Greece", "Persia", "Egypt", "Rome"], correctIndex: 2 },

  // ===== Sports =====
  { q: "How many players are on a football (soccer) team on the field?", options: ["9", "10", "11", "12"], correctIndex: 2 },
  { q: "How often is the FIFA World Cup held?", options: ["Every 2 years", "Every 3 years", "Every 4 years", "Every 5 years"], correctIndex: 2 },
  { q: "How many rings are on the Olympic logo?", options: ["3", "4", "5", "6"], correctIndex: 2 },
  { q: "What is the standard length of a marathon (km)?", options: ["32.2 km", "38.5 km", "42.2 km", "50 km"], correctIndex: 2 },
  { q: "Which sport uses a shuttlecock?", options: ["Tennis", "Squash", "Badminton", "Table Tennis"], correctIndex: 2 },
  { q: "How many players from each team are on the court in basketball?", options: ["4", "5", "6", "7"], correctIndex: 1 },
  { q: "Which country has won the most FIFA World Cups?", options: ["Germany", "Argentina", "Brazil", "Italy"], correctIndex: 2 },
  { q: "Who is widely considered the 'GOAT' of basketball debates alongside LeBron?", options: ["Kobe Bryant", "Michael Jordan", "Magic Johnson", "Shaquille O'Neal"], correctIndex: 1 },
  { q: "Lionel Messi has won how many Ballon d'Or awards (as of 2024)?", options: ["6", "7", "8", "9"], correctIndex: 2 },
  { q: "Which African country won the most AFCON titles?", options: ["Nigeria", "Cameroon", "Egypt", "Ghana"], correctIndex: 2 },

  // ===== Pop culture / Music / Movies =====
  { q: "Who painted the Mona Lisa?", options: ["Vincent van Gogh", "Pablo Picasso", "Leonardo da Vinci", "Michelangelo"], correctIndex: 2 },
  { q: "Who wrote 'Romeo and Juliet'?", options: ["Charles Dickens", "Mark Twain", "William Shakespeare", "Jane Austen"], correctIndex: 2 },
  { q: "Who wrote the Harry Potter series?", options: ["J.R.R. Tolkien", "J.K. Rowling", "C.S. Lewis", "Suzanne Collins"], correctIndex: 1 },
  { q: "Who sang 'Thriller'?", options: ["Prince", "Michael Jackson", "Stevie Wonder", "Lionel Richie"], correctIndex: 1 },
  { q: "Which Marvel movie was released first?", options: ["Iron Man", "Thor", "Captain America", "The Avengers"], correctIndex: 0 },
  { q: "Who painted 'The Starry Night'?", options: ["Claude Monet", "Vincent van Gogh", "Salvador Dalí", "Pablo Picasso"], correctIndex: 1 },
  { q: "Which Nigerian artist sang 'Essence' with Tems?", options: ["Burna Boy", "Davido", "Wizkid", "Rema"], correctIndex: 2 },
  { q: "Which social media platform has a bird as its original logo?", options: ["Instagram", "Twitter / X", "TikTok", "Snapchat"], correctIndex: 1 },
  { q: "Which musical instrument has 88 keys?", options: ["Guitar", "Piano", "Violin", "Harp"], correctIndex: 1 },
  { q: "Who directed the 'Titanic' (1997)?", options: ["Steven Spielberg", "James Cameron", "Christopher Nolan", "Martin Scorsese"], correctIndex: 1 },
  { q: "What's the highest-grossing film of all time (as of 2024)?", options: ["Avatar", "Avengers: Endgame", "Titanic", "Star Wars: The Force Awakens"], correctIndex: 0 },
  { q: "Which Nigerian movie became Netflix's first Nigerian Original?", options: ["King of Boys", "Lionheart", "The Wedding Party", "Citation"], correctIndex: 1 },
  { q: "Who wrote 'Things Fall Apart'?", options: ["Wole Soyinka", "Chinua Achebe", "Chimamanda Adichie", "Ben Okri"], correctIndex: 1 },

  // ===== Misc / Fun =====
  { q: "How many minutes are in a full day?", options: ["1,200", "1,440", "1,640", "2,400"], correctIndex: 1 },
  { q: "Which is the most spoken language in the world by native speakers?", options: ["English", "Spanish", "Hindi", "Mandarin Chinese"], correctIndex: 3 },
  { q: "Which is the tallest mountain in the world?", options: ["K2", "Kilimanjaro", "Mount Everest", "Denali"], correctIndex: 2 },
  { q: "How many colors are in a rainbow?", options: ["5", "6", "7", "8"], correctIndex: 2 },
  { q: "What is the largest mammal in the world?", options: ["African Elephant", "Blue Whale", "Sperm Whale", "Giraffe"], correctIndex: 1 },
  { q: "What is the tallest land animal?", options: ["Elephant", "Giraffe", "Camel", "Rhino"], correctIndex: 1 },
  { q: "A group of lions is called a...?", options: ["Pack", "Herd", "Pride", "Flock"], correctIndex: 2 },
  { q: "How many legs does a spider have?", options: ["6", "8", "10", "12"], correctIndex: 1 },
  { q: "What food is Italy famous for inventing?", options: ["Sushi", "Pizza", "Croissant", "Tacos"], correctIndex: 1 },
  { q: "What gives chili peppers their spicy heat?", options: ["Curcumin", "Capsaicin", "Caffeine", "Citric acid"], correctIndex: 1 },
  { q: "Coffee originated from which country?", options: ["Brazil", "Colombia", "Ethiopia", "Yemen"], correctIndex: 2 },
  { q: "Which currency is used in Japan?", options: ["Won", "Yuan", "Yen", "Ringgit"], correctIndex: 2 },
  { q: "What is the currency of the United Kingdom?", options: ["Euro", "Pound Sterling", "Dollar", "Krone"], correctIndex: 1 },
  { q: "Which animal is known as the 'King of the Jungle'?", options: ["Tiger", "Lion", "Leopard", "Elephant"], correctIndex: 1 },
  { q: "What part of the egg is yellow?", options: ["Shell", "White", "Yolk", "Membrane"], correctIndex: 2 },
  { q: "Which is the only mammal that can truly fly?", options: ["Flying squirrel", "Bat", "Sugar glider", "Colugo"], correctIndex: 1 },

  ...MORE_QUESTIONS,
];

export const QUESTION_DURATION_MS = 15_000; // 15 seconds per question
export const REVEAL_DURATION_MS = 1_000; // how long the answer + leaderboard stay up in auto-play
export const QUESTIONS_PER_GAME = 10; // default when the host doesn't pick
export const QUESTION_COUNT_OPTIONS = [5, 10, 15, 20]; // choices in the host lobby

// Keep a chosen count sensible: a whole number between 1 and the bank size.
export function clampQuestionCount(n) {
  const v = Math.round(Number(n));
  if (!Number.isFinite(v) || v < 1) return QUESTIONS_PER_GAME;
  return Math.min(v, QUESTIONS.length);
}

// Hash a string into a 32-bit signed integer (deterministic across host & players).
function hashString(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h << 5) - h + str.charCodeAt(i);
    h |= 0;
  }
  return h;
}

// Mulberry32 — small deterministic PRNG.
function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Same game.code -> same shuffled order on host and every player.
export function getOrderForGame(code, count = QUESTIONS_PER_GAME) {
  const rng = mulberry32(hashString(code || "x"));
  const indices = Array.from({ length: QUESTIONS.length }, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }
  return indices.slice(0, Math.min(count, QUESTIONS.length));
}

// The questions for one game, copied out of the bank. The host saves this on
// the game row when the game starts, so every phone shows exactly the questions
// the host is marking, even if the app is updated mid-game.
// Each question's options are shuffled too, so the right answer lands on A, B,
// C or D evenly (in the bank it's most often B, which players would spot).
export function pickQuestionsForGame(code, count = QUESTIONS_PER_GAME) {
  const rng = mulberry32(hashString(`${code || "x"}-options`));
  return getOrderForGame(code, clampQuestionCount(count)).map((i) => {
    const { q, options, correctIndex } = QUESTIONS[i];
    const order = options.map((_, j) => j);
    for (let j = order.length - 1; j > 0; j--) {
      const k = Math.floor(rng() * (j + 1));
      [order[j], order[k]] = [order[k], order[j]];
    }
    return {
      q,
      options: order.map((j) => options[j]),
      correctIndex: order.indexOf(correctIndex),
    };
  });
}

// How many questions this game has (from its saved copy, if there is one).
export function getQuestionCount(game, fallback = QUESTIONS_PER_GAME) {
  return Array.isArray(game?.questions) && game.questions.length
    ? game.questions.length
    : fallback;
}

export function getQuestion(game, indexOverride) {
  if (!game) return null;
  const idx = indexOverride !== undefined ? indexOverride : game.current_question;
  if (idx < 0) return null;
  // Prefer the copy saved on the game when it started.
  if (Array.isArray(game.questions) && game.questions.length) {
    return game.questions[idx] || null;
  }
  // Older games (or a database without the `questions` column): look the
  // question up in this copy of the app's bank.
  // Use the whole shuffled order so games longer than the default still work.
  // (The first N are the same whatever the count, so host and players agree.)
  const order = getOrderForGame(game.code, QUESTIONS.length);
  return QUESTIONS[order[idx]] || null;
}
