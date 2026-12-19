// Original simulator data. Team/player names are factual identifiers; all artwork,
// ratings and themes in this app are original. Ratings/base prices are simulator
// values, NOT real statistics. Real batting/bowling stats are never fabricated:
// they stay as placeholders until the host imports CSV/JSON with source + date.
// "*" after a name = overseas player. Squads reference IPL 2025/2026 pools.

export const TEAMS = [
  { code: 'CSK', name: 'Chennai Super Kings', color: '#f5c518', color2: '#1c4ed8', theme: [523, 659, 784, 659, 880] },
  { code: 'MI', name: 'Mumbai Indians', color: '#2f7fe0', color2: '#0b2a5b', theme: [440, 554, 659, 880, 659] },
  { code: 'RCB', name: 'Royal Challengers Bengaluru', color: '#e5322d', color2: '#1a1a1a', theme: [494, 587, 740, 587, 988] },
  { code: 'KKR', name: 'Kolkata Knight Riders', color: '#7b3fe4', color2: '#f5c518', theme: [466, 587, 698, 932, 698] },
  { code: 'RR', name: 'Rajasthan Royals', color: '#ec4fa0', color2: '#1c4ed8', theme: [587, 740, 880, 740, 1175] },
  { code: 'SRH', name: 'Sunrisers Hyderabad', color: '#f97316', color2: '#111827', theme: [415, 523, 622, 831, 622] },
  { code: 'DC', name: 'Delhi Capitals', color: '#2563eb', color2: '#dc2626', theme: [392, 494, 587, 784, 587] },
  { code: 'PBKS', name: 'Punjab Kings', color: '#dc2626', color2: '#f8fafc', theme: [349, 440, 523, 698, 523] },
  { code: 'GT', name: 'Gujarat Titans', color: '#b8912f', color2: '#0f2a43', theme: [370, 466, 554, 740, 554] },
  { code: 'LSG', name: 'Lucknow Super Giants', color: '#38bdf8', color2: '#f97316', theme: [554, 698, 831, 698, 1109] },
];

// Initial squads (trading + retention happen from these). First 6 = core.
const SQUADS = {
  CSK: 'MS Dhoni,Ruturaj Gaikwad,Ravindra Jadeja,Shivam Dube,Matheesha Pathirana*,Noor Ahmad*,Rachin Ravindra*,Khaleel Ahmed,Rahul Tripathi,Vijay Shankar,Sam Curran*,Devon Conway*,Ravichandran Ashwin,Deepak Hooda,Anshul Kamboj,Gurjapneet Singh,Nathan Ellis*,Jamie Overton*,Kamlesh Nagarkoti,Mukesh Choudhary,Shaik Rasheed,Andre Siddarth,Vansh Bedi,Ramakrishna Ghosh,Shreyas Gopal',
  MI: 'Rohit Sharma,Hardik Pandya,Jasprit Bumrah,Suryakumar Yadav,Tilak Varma,Trent Boult*,Ryan Rickelton*,Will Jacks*,Mitchell Santner*,Deepak Chahar,Naman Dhir,Robin Minz,Karn Sharma,Reece Topley*,Lizaad Williams*,Ashwani Kumar,Raj Angad Bawa,Vignesh Puthur,Satyanarayana Raju,Bevon Jacobs*,Arjun Tendulkar,Shrijith Krishnan,Mujeeb Ur Rahman*,Corbin Bosch*,Raghu Sharma',
  RCB: 'Virat Kohli,Rajat Patidar,Phil Salt*,Josh Hazlewood*,Liam Livingstone*,Krunal Pandya,Tim David*,Jitesh Sharma,Bhuvneshwar Kumar,Yash Dayal,Suyash Sharma,Rasikh Salam Dar,Manoj Bhandage,Jacob Bethell*,Devdutt Padikkal,Swastik Chikara,Romario Shepherd*,Nuwan Thushara*,Lungi Ngidi*,Abhinandan Singh,Mohit Rathee,Swapnil Singh,Tim Seifert*,Blessing Muzarabani*,Mayank Agarwal',
  KKR: 'Ajinkya Rahane,Sunil Narine*,Andre Russell*,Rinku Singh,Varun Chakravarthy,Quinton de Kock*,Venkatesh Iyer,Harshit Rana,Ramandeep Singh,Angkrish Raghuvanshi,Spencer Johnson*,Anrich Nortje*,Rahmanullah Gurbaz*,Manish Pandey,Moeen Ali*,Rovman Powell*,Vaibhav Arora,Mayank Markande,Umran Malik,Luvnith Sisodia,Anukul Roy,Chetan Sakariya,Shivam Mavi,Sisanda Magala*,Daksh Kamra',
  RR: 'Sanju Samson,Yashasvi Jaiswal,Riyan Parag,Dhruv Jurel,Shimron Hetmyer*,Jofra Archer*,Wanindu Hasaranga*,Maheesh Theekshana*,Sandeep Sharma,Tushar Deshpande,Nitish Rana,Shubham Dubey,Yudhvir Singh Charak,Akash Madhwal,Kumar Kartikeya,Kunal Rathore,Ashok Sharma,Kwena Maphaka*,Fazalhaq Farooqi*,Vaibhav Suryavanshi,Lhuan-dre Pretorius*,Nandre Burger*,Donovan Ferreira*,Adam Milne*,Sushant Mishra',
  SRH: 'Pat Cummins*,Travis Head*,Abhishek Sharma,Heinrich Klaasen*,Nitish Kumar Reddy,Ishan Kishan,Mohammed Shami,Harshal Patel,Adam Zampa*,Rahul Chahar,Jaydev Unadkat,Abhinav Manohar,Atharva Taide,Aniket Verma,Eshan Malinga*,Kamindu Mendis*,Brydon Carse*,Wiaan Mulder*,Sachin Baby,Simarjeet Singh,Zeeshan Ansari,Smaran Ravichandran,Jack Edwards*,Harsh Dubey,Onkar Tarmale',
  DC: 'Axar Patel,KL Rahul,Kuldeep Yadav,Mitchell Starc*,Tristan Stubbs*,Jake Fraser-McGurk*,Faf du Plessis*,T Natarajan,Mukesh Kumar,Ashutosh Sharma,Sameer Rizvi,Abishek Porel,Karun Nair,Dushmantha Chameera*,Mohit Sharma,Darshan Nalkande,Vipraj Nigam,Ajay Mandal,Manvanth Kumar,Madhav Tiwari,Tripurana Vijay,Sediqullah Atal*,Ben Duckett*,Harry Brook*,Pathum Nissanka*',
  PBKS: 'Shreyas Iyer,Arshdeep Singh,Yuzvendra Chahal,Marcus Stoinis*,Glenn Maxwell*,Marco Jansen*,Shashank Singh,Prabhsimran Singh,Nehal Wadhera,Josh Inglis*,Lockie Ferguson*,Azmatullah Omarzai*,Harpreet Brar,Vijaykumar Vyshak,Yash Thakur,Musheer Khan,Priyansh Arya,Xavier Bartlett*,Aaron Hardie*,Vishnu Vinod,Harnoor Singh,Kuldeep Sen,Pyla Avinash,Suryansh Shedge,Praveen Dubey',
  GT: 'Shubman Gill,Rashid Khan*,Jos Buttler*,Kagiso Rabada*,Mohammed Siraj,Sai Sudharsan,Washington Sundar,Rahul Tewatia,Shahrukh Khan,Prasidh Krishna,Gerald Coetzee*,Glenn Phillips*,Mahipal Lomror,Kumar Kushagra,Anuj Rawat,Manav Suthar,Ishant Sharma,Jayant Yadav,Gurnoor Brar,Arshad Khan,Sherfane Rutherford*,Dasun Shanaka*,Karim Janat*,Kulwant Khejroliya,Nishant Sindhu',
  LSG: 'Rishabh Pant,Nicholas Pooran*,David Miller*,Aiden Markram*,Mitchell Marsh*,Ravi Bishnoi,Mayank Yadav,Avesh Khan,Abdul Samad,Ayush Badoni,Akash Deep,Shardul Thakur,Shahbaz Ahmed,Himmat Singh,Matthew Breetzke*,Shamar Joseph*,Digvesh Singh Rathi,Prince Yadav,Rajvardhan Hangargekar,Arshin Kulkarni,Yuvraj Chaudhary,Akash Singh,Manimaran Siddharth,Aryan Juyal,Will O Rourke*',
};

// Extra auction-pool names (released / unsold / 2026 auction reference).
const EXTRA = `Prithvi Shaw,Sarfaraz Khan,Hanuma Vihari,Umesh Yadav,Navdeep Saini,Kartik Tyagi,Mohsin Khan,Piyush Chawla,Amit Mishra,Krishnappa Gowtham,Jagadeesha Suchith,Baba Indrajith,Narayan Jagadeesan,Anmolpreet Singh,Mandeep Singh,Sheldon Jackson,Srikar Bharat,Upendra Yadav,Ricky Bhui,Mohammed Azharuddeen,Tanmay Agarwal,Rohan Kunnummal,Abhimanyu Easwaran,Priyank Panchal,Baba Aparajith,R Sai Kishore,Murugan Ashwin,Vidwath Kaverappa,Siddarth Kaul,Basil Thampi,Sandeep Warrier,Varun Aaron,Dhawal Kulkarni,Gurkeerat Singh Mann,Harpreet Singh Bhatia,Ankush Bains,Vishnu Solanki,Shubham Khajuria,Akshath Reddy,Salman Nizar,Shivam Chauhan,Apoorv Wankhade,Rajesh Bishnoi,Deepak Jagbir Hooda,Shams Mulani,Harsh Tyagi,Saransh Jain,Rajvardhan Hangargekar,Aniket Choudhary,Kuldeep Khejroliya,Pankaj Jaswal,Akash Vashisht,Mayank Dagar,Ansh Patel,Saurabh Kumar,Dhruv Shorey,Anustup Majumdar,Abhishek Raman,Sudip Chatterjee,Manoj Tiwary,Riyan Parag,Kunal Chandela,Shantanu Mishra,Ankit Bawne,Rahul Dalal,Himanshu Rana,Shubham Rohilla,Yashu Sharma,Sumit Kumar,Ankit Kumar,Parth Vats,Mayank Shandilya,Rohit Sharma Haryana,Anshul Kamboj,Harshal Patel,Aman Kumar,Nishant Sindhu,Parth Desai,Chirag Jani,Arzan Nagwaswalla,Chintan Gaja,Priyam Garg,Sameer Rizvi,Shiva Singh,Bhuvneshwar Kumar,Zephaniah Edmunds,Rajkumar Pal,Shivam Sharma,Karan Sharma,Sandeep Tomar,Aditya Tare,Shivam Dube,Khaleel Ahmed,Sarfaraz Khan,Prithvi Shaw,Aakash Parkar,Tanush Kotian,Shams Mulani,Royston Dias,Tushar Deshpande,Prasad Pawar,Hardik Tamore,Suved Parkar,Angkrish Raghuvanshi,Shreyas Iyer,Suryakumar Yadav,Ajinkya Rahane,Dhawal Kulkarni,Shivam Mavi,Shardul Thakur,Deepak Chahar,Ruturaj Gaikwad,Devon Conway,Kane Williamson*,Dewald Brevis*,Tim Southee*,Jonny Bairstow*,Jason Roy*,Alex Hales*,Dawid Malan*,Chris Woakes*,Adil Rashid*,Mark Wood*,Ollie Pope*,Zak Crawley*,Gus Atkinson*,Matthew Potts*,Saqib Mahmood*,Rehan Ahmed*,Tom Banton*,Will Smeed*,Jordan Cox*,Dan Lawrence*,Sam Hain*,James Vince*,Laurie Evans*,Harry Tector*,Paul Stirling*,Josh Little*,Curtis Campher*,George Dockrell*,Mark Adair*,Lorcan Tucker*,Steve Smith*,David Warner*,Nathan Lyon*,Todd Murphy*,Ashton Agar*,Ashton Turner*,D'Arcy Short*,Ben McDermott*,Josh Philippe*,Alex Carey*,Matthew Wade*,Moises Henriques*,Daniel Sams*,Sean Abbott*,Ben Dwarshuis*,Lance Morris*,Jhye Richardson*,Riley Meredith*,Billy Stanlake*,Kane Richardson*,Andrew Tye*,Jason Behrendorff*,Chris Green*,Cooper Connolly*,Sam Konstas*,Nathan McSweeney*,Beau Webster*,Michael Neser*,Scott Boland*,Brendan Doggett*,Fergus O'Neill*,Oliver Davies*,Matthew Short*,Cameron Bancroft*,Cameron Green*,Daryl Mitchell*,Matt Henry*,Kyle Jamieson*,Ish Sodhi*,Michael Bracewell*,Mark Chapman*,Finn Allen*,Tom Latham*,Will Young*,Henry Nicholls*,Colin Munro*,Jimmy Neesham*,Colin de Grandhomme*,Blair Tickner*,Ben Sears*,Jacob Duffy*,Zak Foulkes*,Reeza Hendricks*,Rassie van der Dussen*,Temba Bavuma*,Kyle Verreynne*,Andile Phehlukwayo*,Wayne Parnell*,Bjorn Fortuin*,Tabraiz Shamsi*,Keshav Maharaj*,George Linde*,Eathan Bosch*,Tony de Zorzi*,David Bedingham*,Keegan Petersen*,Zubayr Hamza*,Patrick Kruger*,Mihlali Mpongwana*,Ottniel Baartman*,Duan Jansen*,Jason Holder*,Kyle Mayers*,Brandon King*,Shai Hope*,Evin Lewis*,Johnson Charles*,Roston Chase*,Keemo Paul*,Odean Smith*,Alzarri Joseph*,Jayden Seales*,Akeal Hosein*,Gudakesh Motie*,Fabian Allen*,Dominic Drakes*,Obed McCoy*,Sheldon Cottrell*,Oshane Thomas*,Yannic Cariah*,Kevin Sinclair*,Jewel Andrew*,Amir Jangoo*,Justin Greaves*,Kavem Hodge*,Alick Athanaze*,Kusal Mendis*,Charith Asalanka*,Angelo Mathews*,Dhananjaya de Silva*,Avishka Fernando*,Kusal Perera*,Bhanuka Rajapaksa*,Chamika Karunaratne*,Dunith Wellalage*,Jeffrey Vandersay*,Dilshan Madushanka*,Asitha Fernando*,Kasun Rajitha*,Lahiru Kumara*,Binura Fernando*,Janith Liyanage*,Sadeera Samarawickrama*,Naveen-ul-Haq*,Mohammad Nabi*,Gulbadin Naib*,Ibrahim Zadran*,Allah Ghazanfar*,Qais Ahmad*,Shakib Al Hasan*,Mustafizur Rahman*,Litton Das*,Taskin Ahmed*,Mehidy Hasan Miraz*,Towhid Hridoy*,Najmul Hossain Shanto*,Sikandar Raza*,Richard Ngarava*,Brian Bennett*,Ryan Burl*,Ben Stokes*,Jofra Archer*,Harry Brook*,Ben Duckett*,Sam Curran*,Liam Livingstone*,Phil Salt*,Jos Buttler*,Will Jacks*,Jacob Bethell*,Jamie Overton*,Reece Topley*,Brydon Carse*,Gus Atkinson*,Saqib Mahmood*,Adil Rashid*,Moeen Ali*,Chris Woakes*,Mark Wood*,Tom Curran*,David Willey*,Sam Billings*,James Vince*,Dawid Malan*,Jason Roy*,Alex Hales*,Jonny Bairstow*,Eoin Morgan*,Joe Root*,Ben Foakes*,Ollie Robinson*,Stuart Broad*,James Anderson*,Chris Jordan*,Tymal Mills*,Luke Wood*,John Turner*,Josh Tongue*,Matthew Fisher*,Craig Overton*,Lewis Gregory*,Ben Green*,George Garton*,Will Rhodes*,Ed Barnard*,Dillon Pennington*,Olly Stone*,Brydon Carse*,Zak Chappell*,Sam Cook*,Jamie Porter*,Simon Harmer*,Ravi Bopara*,Ryan ten Doeschate*,Roelof van der Merwe*,Paul van Meekeren*,Bas de Leede*,Scott Edwards*,Max O'Dowd*,Vikramjit Singh*,Logan van Beek*,Aryan Dutt*,Shariz Ahmad*,Teja Nidamanuru*,Wesley Barresi*,Colin Ackermann*,Brandon Glover*,Fred Klaassen*,Timm van der Gugten*,Shane Snater*,Vivian Kingma*,Ryan Klein*,Kyle Klein*,Noah Croes*,Michael Levitt*,Saquib Zulfiqar*,Sikander Zulfiqar*,Asad Zulfiqar*,Musa Ahmed*,Sybrand Engelbrecht*,Stephan Myburgh*,Tobias Visee*,Pieter Seelaar*,Ben Cooper*,Roelof van der Merwe*,Peter Borren*,Mudassar Bukhari*,Ahsan Malik*,Pieter Seelaar*,Wesley Barresi*,Stephan Myburgh*,Michael Swart*,Eric Szwarczynski*,Tom Cooper*,Alexei Kervezee*,Daan van Bunge*,Atse Buurman*,Wilfred Diepeveen*,Maurits Jonkman*,Bernard Loots*,Mark Jonkman*,Lesley Stokkers*,Berend Westdijk*,Paul van Meekeren*,Vivian Kingma*,Shane Snater*,Fred Klaassen*,Brandon Glover*,Logan van Beek*,Bas de Leede*,Scott Edwards*,Max O'Dowd*,Vikramjit Singh*,Aryan Dutt*,Shariz Ahmad*,Teja Nidamanuru*,Colin Ackermann*,Ryan Klein*,Kyle Klein*,Noah Croes*,Michael Levitt*,Saquib Zulfiqar*,Sikander Zulfiqar*,Asad Zulfiqar*,Musa Ahmed*,Sybrand Engelbrecht*`;

const WK = new Set(['MS Dhoni','Sanju Samson','Rishabh Pant','KL Rahul','Ishan Kishan','Jitesh Sharma','Dhruv Jurel','Prabhsimran Singh','Heinrich Klaasen*','Quinton de Kock*','Phil Salt*','Jos Buttler*','Nicholas Pooran*','Ryan Rickelton*','Rahmanullah Gurbaz*','Tristan Stubbs*','Josh Inglis*','Devon Conway*','Tim Seifert*','Lhuan-dre Pretorius*','Ben Duckett*','Robin Minz','Kumar Kushagra','Abishek Porel','Aryan Juyal','Kunal Rathore','Luvnith Sisodia','Shrijith Krishnan','Vishnu Vinod','Shaik Rasheed','Vansh Bedi','Anuj Rawat','Narayan Jagadeesan','Srikar Bharat','Sheldon Jackson','Upendra Yadav','Mohammed Azharuddeen','Baba Indrajith','Alex Carey*','Matthew Wade*','Josh Philippe*','Ben McDermott*','Tom Latham*','Kusal Mendis*','Kusal Perera*','Sadeera Samarawickrama*','Litton Das*','Shai Hope*','Johnson Charles*','Amir Jangoo*','Jewel Andrew*','Lorcan Tucker*','Kyle Verreynne*','Tony de Zorzi*','Sam Billings*','Ben Foakes*','Jonny Bairstow*','Jordan Cox*','Tom Banton*','Laurie Evans*','Scott Edwards*','Noah Croes*']);
const BOWL = /Bumrah|Archer|Boult|Hazlewood|Starc|Rabada|Cummins|Pathirana|Nortje|Ferguson|Chahal|Kuldeep|Varun Chakravarthy|Bishnoi|Rashid|Noor|Zampa|Hasaranga|Theekshana|Arshdeep|Bhuvneshwar|Siraj|Shami|Harshal|Deepak Chahar|Avesh|Prasidh|Khaleel|Mukesh Kumar|Mukesh Choudhary|Natarajan|Harshit|Mayank Yadav|Akash Deep|Shardul|Unadkat|Tushar Deshpande|Vaibhav Arora|Sandeep Sharma|Yash Dayal|Rahul Chahar|Karn Sharma|Shreyas Gopal|Markande|Umran|Chetan Sakariya|Anshul Kamboj|Kamboj|Simarjeet|Ashwani|Vignesh|Malinga|Nathan Ellis|Overton|Topley|Lizaad|Mujeeb|Thushara|Ngidi|Muzarabani|Spencer Johnson|Maphaka|Farooqi|Nandre Burger|Milne|Sushant Mishra|Brydon Carse|Chameera|Mohit Sharma|Mohit Rathee|Darshan Nalkande|Vipraj|Zeeshan|Digvesh|Suyash|Rasikh|Abhinandan|Bartlett|Yash Thakur|Vyshak|Kuldeep Sen|Coetzee|Ishant|Jayant|Gurnoor|Arshad|Kulwant|Shamar|Prince Yadav|Hangargekar|Akash Singh|Manimaran Siddharth|O Rourke|Umesh|Saini|Tyagi|Mohsin|Piyush|Amit Mishra|Suchith|Kaul|Thampi|Warrier|Varun Aaron|Kulkarni|Southee|Woakes|Mark Wood|Atkinson|Potts|Mahmood|Lyon|Murphy|Ashton Agar|Dwarshuis|Lance Morris|Richardson|Meredith|Stanlake|Tye|Behrendorff|Neser|Boland|Doggett|Matt Henry|Jamieson|Sodhi|Tickner|Sears|Duffy|Foulkes|Shamsi|Maharaj|Baartman|Duan Jansen|Holder|Alzarri|Seales|Hosein|Motie|McCoy|Cottrell|Oshane Thomas|Madushanka|Asitha|Rajitha|Kumara|Binura|Naveen|Ghazanfar|Qais|Mustafizur|Taskin|Ngarava|Josh Little|Adair|Shakib|Mehidy|Stokes|Curran|Jordan|Mills|Luke Wood|John Turner|Tongue|Fisher|Overton|Gregory|Garton|Pennington|Olly Stone|Chappell|Sam Cook|Porter|Harmer|van Meekeren|van Beek|Dutt|Shariz|Klaassen|van der Gugten|Snater|Kingma|Klein|Bukhari|Umran Malik|Jonkman|Loots|Westdijk/;
const AR = /Jadeja|Hardik|Axar|Krunal|Stoinis|Maxwell|Jansen|Russell|Narine|Livingstone|Sam Curran|Rachin|Santner|Will Jacks|Moeen|Powell|Shepherd|Bethell|Riyan Parag|Nitish Kumar|Abhishek Sharma|Kamindu|Mulder|Jack Edwards|Markram|Mitchell Marsh|Azmatullah|Washington Sundar|Tewatia|Glenn Phillips|Rutherford|Shanaka|Karim Janat|Abdul Samad|Badoni|Shahbaz|Himmat|Venkatesh|Ramandeep|Anukul|Hooda|Vijay Shankar|Ashwin|Dube|Tilak|Naman Dhir|Raj Angad|Arjun Tendulkar|Corbin Bosch|Shashank|Nehal|Harpreet Brar|Musheer|Suryansh|Praveen Dubey|Shahrukh|Mahipal|Manav Suthar|Nishant Sindhu|Arshin|Yuvraj Chaudhary|Gowtham|Shams Mulani|Saransh Jain|Chirag Jani|Priyam Garg|Tanush Kotian/;

const BAT = new Set(['Ruturaj Gaikwad','Rahul Tripathi','Yashasvi Jaiswal','Shubman Gill','Virat Kohli','Rohit Sharma','Suryakumar Yadav','Tilak Varma','Rinku Singh','Rajat Patidar','Sai Sudharsan','Travis Head*','Shreyas Iyer','Ajinkya Rahane','Venkatesh Iyer','Angkrish Raghuvanshi','Nitish Rana','Shubham Dubey','Vaibhav Suryavanshi','Devdutt Padikkal','Swastik Chikara','Mayank Agarwal','Manish Pandey','Karun Nair','Sameer Rizvi','Ashutosh Sharma','Priyansh Arya','Nehal Wadhera','Shashank Singh','Aniket Verma','Atharva Taide','Abhinav Manohar','Sachin Baby','Smaran Ravichandran','Shahrukh Khan','Mahipal Lomror','Anuj Rawat','Kumar Kushagra','David Miller*','Faf du Plessis*','Jake Fraser-McGurk*','Harry Brook*','Pathum Nissanka*','Glenn Phillips*','Sherfane Rutherford*','Rovman Powell*','Shimron Hetmyer*','Prithvi Shaw','Sarfaraz Khan','Hanuma Vihari','Joe Root*','Kane Williamson*','Steve Smith*','David Warner*','Dewald Brevis*']);
function hash(s) { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
function roleOf(name) {
  if (WK.has(name)) return 'Wicketkeeper';
  if (BAT.has(name)) return 'Batsman';
  if (AR.test(name)) return 'All-rounder';
  if (BOWL.test(name)) return 'Bowler';
  const r = hash(name) % 10;
  return r < 7 ? 'Batsman' : r < 9 ? 'All-rounder' : 'Bowler';
}
function ratingOf(name, idx, core) {
  const h = hash(name) % 100;
  if (core && idx < 2) return 90 + (h % 7);
  if (core && idx < 6) return 84 + (h % 8);
  if (core) return 72 + (h % 14);
  return 64 + (h % 24);
}
function baseOf(rating) {
  if (rating >= 90) return 2;
  if (rating >= 85) return 1;
  if (rating >= 80) return 0.75;
  if (rating >= 75) return 0.5;
  if (rating >= 70) return 0.3;
  return 0.2;
}

const seen = new Set();
export const PLAYERS = [];
function add(raw, formerTeam, idx, core) {
  const overseas = raw.endsWith('*');
  const name = raw.replace(/\*$/, '').trim();
  const key = name.toLowerCase();
  if (!name || seen.has(key)) return;
  seen.add(key);
  const rating = ratingOf(name, idx, core);
  PLAYERS.push({
    id: 'p' + (PLAYERS.length + 1),
    name,
    overseas,
    nationality: overseas ? 'Overseas' : 'India',
    flag: overseas ? '🌍' : '🇮🇳',
    age: null, // placeholder until imported — never fabricated
    role: roleOf(raw),
    battingStyle: null,
    bowlingStyle: null,
    basePrice: baseOf(rating),
    rating,
    formerTeam: formerTeam || null,
    core: !!core && idx < 6,
  });
}
for (const [code, list] of Object.entries(SQUADS)) {
  list.split(',').forEach((raw, i) => add(raw.trim(), code, i, true));
}
const extraList = EXTRA.split(',').map((x) => x.trim()).filter(Boolean);
// deterministic shuffle so the capped pool mixes Indian + overseas names
extraList.sort((a, b) => hash(a) - hash(b));
for (let i = 0; i < extraList.length && PLAYERS.length < 354; i++) add(extraList[i], null, i, false);

export const PLAYER_BY_ID = Object.fromEntries(PLAYERS.map((p) => [p.id, p]));
export const TEAM_BY_CODE = Object.fromEntries(TEAMS.map((t) => [t.code, t]));
export const TIMER_OPTIONS = [3, 5, 8, 12, 14, 18, 20, 25, 30];
export const PURSE = 150;
export const MAX_SQUAD = 25;
export const MAX_OVERSEAS = 8;
