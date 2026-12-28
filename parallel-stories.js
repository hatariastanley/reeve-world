// Parallel stories chosen to match Reeve's love of cars and fast machines (plus a few bridges to dinosaurs, space and mysteries).
// Original vector art lives in img/<id>.svg; credits are in credits.js and credits.html.
// In every quiz question the first answer is the correct one; the app shuffles them.
window.STORIES.push(
{ id:"f1tires", topic:"cars", emoji:"🏎️", title:"Why Race Car Tires Are Sticky", hook:"Race cars have no tread on their tires. That is not a mistake!", tags:["cars","racing","speed","science","tires"],
  alt:"A red Formula race car taking a corner on a sunny track with wide black tires",
  pages:[
    ["No Treads Allowed","Look at the tires on a family car. They have grooves, like little channels for rain to run away. Now look at a Formula 1 race car on a dry day. Its tires are completely smooth! They are called {slicks|smooth tires with no grooves}. Smooth rubber touches more of the road. More road means more grip, and more grip means the car can turn and speed up without sliding."],
    ["Hot Rubber Grips","Why do race cars warm their tires before the start? Cold rubber is hard and a bit slippery. Warm rubber is soft and sticky, a little like a chewing gum that has been in your pocket! Teams wrap special {blankets|warm covers} around the tires to heat them up. When the tires are just right, the car can lean into a corner at amazing speed."],
    ["Pick Your Rubber","Not all race tires are the same. Soft rubber grips the most, but it wears out fast. Hard rubber lasts longer, but it does not grip quite as much. Teams choose between soft, medium and hard {compounds|different mixes of rubber made for different jobs}. A red stripe on the side means super soft. A white stripe means hard. It is a big chess game with rubber!"],
    ["One Tiny Secret","Drivers also try to keep the rubber in the sweet spot, not too cold and not too hot. If they spin the wheels too much, the rubber gets scorched and loses its grip. That is why you see race cars sliding gently to warm up slowly. Sticky tires are the reason a race car can turn so sharply and still stay on the road."]],
  wow:"A Formula 1 tire can last only about 20 to 40 laps, and it can heat up to about 100 degrees Celsius while racing.",
  quiz:[
    {q:"Why do Formula 1 cars use smooth tires on a dry track?",a:["Smooth rubber touches more of the road for grip","Smooth tires are much lighter to carry","Smooth tires make the car go backwards"],page:0},
    {q:"What happens to rubber when it warms up?",a:["It gets softer and stickier","It turns into glass","It shrinks to half its size"],page:1},
    {q:"What does a red stripe on a race tire mean?",a:["A soft, grippy compound","A tire for snow and ice","A spare tire that is flat"],page:2}]},

{ id:"monsterjump", topic:"cars", emoji:"🛻", title:"How a Monster Truck Jumps So High", hook:"Those tires are taller than a grown-up. And the truck can fly!", tags:["cars","monster trucks","racing","science","speed"],
  alt:"A big blue monster truck with enormous tires flying through the air over a ramp",
  pages:[
    ["Taller Than a Grown-Up","A monster truck is a pickup truck on giant stilts. Its tires are about 66 inches tall. That is taller than most grown-ups! Those huge tires roll over rocks, mud and even other cars. But how does a truck that heavy get up in the air? The secret is not just a big engine. It is what hides between the truck and the wheels."],
    ["Springs and Shocks","Under each corner is a long {suspension|the springs and arms that connect a vehicle to its wheels}. Monster trucks have extra-long suspension that can stretch out more than a meter. Big {shock absorbers|tubes that slow down bouncing} keep the wheels pressed to the ground. When the truck lands, they squish and spring back, like a super-strong pogo stick."],
    ["Up the Ramp","To jump, the driver aims at a ramp. As the truck climbs, all that forward speed turns into upward motion. At the top of the ramp, the wheels leave the ground. For a moment the whole truck is flying! Gravity pulls it back down, and the suspension is ready to soak up the bump. Drivers practice this a lot so they land straight."],
    ["Crush or Jump?","Monster trucks are famous for crushing old cars, but they also race over ramps and mud pits. Some even do big {donuts|spinning in a tight circle}, throwing mud everywhere. The driver has a special {remote control|a small switch that cuts the engine from outside} for safety. Big tires, long springs and a brave driver make the whole show work."]],
  wow:"The first monster truck, Bigfoot, was built in 1975 from a Ford pickup with enormous tractor tires.",
  quiz:[
    {q:"About how tall are a monster truck's tires?",a:["About 66 inches, taller than a grown-up","About 6 inches, like a skateboard","About 10 feet, like a room"],page:0},
    {q:"What slows down the bouncing when the truck lands?",a:["Shock absorbers","A big parachute","The spare tire"],page:1},
    {q:"What turns the truck's forward speed into a jump?",a:["Driving up a ramp","Turning off the engine","Putting on the brakes"],page:2}]},

{ id:"electriccar", topic:"cars", emoji:"⚡", title:"The Car That Runs on a Battery", hook:"No gas, no exhaust, no loud rumble. Just electricity and magnets!", tags:["cars","electric","science","batteries","speed"],
  alt:"A bright blue electric car plugged into a home charger under a sunny sky",
  pages:[
    ["A Giant Battery on Wheels","An electric car does not drink gasoline. It carries a big {battery|a box that stores electricity for later}. You plug it in at home, just like charging a tablet, only bigger. Overnight, electricity flows into the battery. In the morning the car is ready to roll, with no trip to the gas station."],
    ["Magnets Make It Spin","Inside the car is an {electric motor|a machine that uses electricity to spin}. Electricity runs through wires and makes changing magnets. Those magnets push and pull on each other, spinning a shaft that turns the wheels. That is why an electric car can zoom away from a stop so smoothly. No little explosions needed!"],
    ["Brakes That Give Back","Here is a clever trick. When you lift your foot off the pedal, the motor spins backwards like a generator. That slows the car down and {recharges|puts a little electricity back into} the battery at the same time! It is called {regenerative braking|slowing down while making new electricity}. City driving is full of stops, so this helps a lot."],
    ["Clean Air, Quiet Streets","An electric car has no exhaust pipe, so it does not puff smoke into the air where people walk. It is also very quiet, which is why some electric cars make a gentle humming sound to help people hear them coming. Big batteries are heavy, so engineers keep finding lighter ways to store more power."]],
  wow:"Some electric cars can go from 0 to 60 miles an hour in under 2 seconds, faster than most roller coasters start.",
  quiz:[
    {q:"What stores the power in an electric car?",a:["A big battery","A tank of gasoline","A giant spring"],page:0},
    {q:"What makes the wheels spin in an electric car?",a:["An electric motor with magnets","Loud explosions","A windmill on the roof"],page:1},
    {q:"What does regenerative braking do?",a:["Slows the car and puts a little power back in the battery","Makes the car go faster downhill","Pumps up the tires"],page:2}]},

{ id:"firstbike", topic:"history", emoji:"🚲", title:"The Bone-Shaker That Started Bike Racing", hook:"The first bicycle had no pedals. You had to push with your feet!", tags:["bicycles","bikes","racing","history","speed"],
  alt:"A wooden two-wheeled early bicycle with no pedals rolling on a cobblestone road",
  pages:[
    ["Two Wheels in a Line","In 1817, a German inventor named Karl Drais made a wooden machine with two wheels, one behind the other. It had no pedals and no engine. You sat on a little seat and pushed yourself along with your feet, like scooting. He called it a {Laufmaschine|running machine}. People also nicknamed it the {draisine|a name for Drais's two-wheeled scooter}."],
    ["A Scooter Craze","Drais's idea took off! People in Europe loved zipping along on two wheels instead of walking. But the roads were bumpy, and the machine had no springs. Your teeth rattled with every stone. Still, it was faster than walking, and soon people were racing each other on {cobblestone|rough streets made of small round stones}."],
    ["Add the Pedals","About 40 years later, inventors added pedals to the front wheel. These early bikes were called {velocipedes|early bicycles with pedals}, or \"bone-shakers\" because they were so bumpy. Riders wore tall hats and went fast enough to scare horses. Later, a bigger front wheel helped each pedal turn go farther, and racing clubs popped up everywhere."],
    ["The Bike Road to Flight","Here is a wild connection. Two brothers who owned a bicycle shop, Orville and Wilbur Wright, used what they knew about balance and steering to build the first airplane. Bikes taught people how to balance on two wheels. That same idea helped humans learn to fly!"]],
  wow:"Karl Drais's first two-wheeled machine had a front wheel you could turn to steer, and it could reach about 10 miles an hour on good ground.",
  quiz:[
    {q:"How did riders move the very first bicycle?",a:["They pushed with their feet","They pedaled with their feet","They used a small motor"],page:0},
    {q:"Why were early pedal bikes called bone-shakers?",a:["They had no springs and rattled on bumpy roads","They shook out your teeth on purpose","They were made of bones"],page:1},
    {q:"What did the Wright brothers learn from bicycles?",a:["Balance and steering","How to make rubber tires","How to build a car engine"],page:3}]},

{ id:"bullettrain", topic:"cars", emoji:"🚄", title:"The Train That Out-Races a Car", hook:"A long pointed nose helps this train fly down the track at 200 miles an hour.", tags:["trains","speed","fast machines","science","maglev"],
  alt:"A sleek white bullet train with a long pointed nose speeding past green hills",
  pages:[
    ["A Very Fast Idea","In 1964, Japan opened a new kind of train called the {Shinkansen|Japan's super-fast bullet train}. Its first trip ran between Tokyo and Osaka just before the Olympic Games. It could go 130 miles an hour, much faster than the cars on the highway next to it. Today, bullet trains can zip past 180 miles an hour."],
    ["That Pointy Nose","Why does a bullet train look like a long pencil? Air pushes against anything moving fast. A flat front would crash into the air like a wall. A long, smooth nose lets the air slide around the train. That is called {aerodynamics|the way air flows around moving things}. It uses less energy and makes less noise, especially inside tunnels."],
    ["No Swerving Allowed","Bullet trains run on special tracks with wide, gentle curves. They also have super strong {brakes|things that slow a vehicle down} and computers watching the rails. A train this fast needs a lot of room to stop, so it cannot make quick turns like a race car. Smooth tracks and clever signals keep everyone safe."],
    ["A Smooth Ride","Inside, the ride is so steady that you can balance a coin on a little table. Many travelers say it feels quiet and calm, even at huge speed. Faster trains mean short trips between cities, with no traffic jams and no airport lines. It is a fast machine that carries hundreds of people at once!"]],
  wow:"The first Shinkansen ran in 1964 and carried more than 100 million passengers in its first 11 years.",
  quiz:[
    {q:"Why does a bullet train have a long pointed nose?",a:["So air slides around it smoothly","So it can carry more suitcases","So it can swerve like a car"],page:1},
    {q:"What helps a bullet train stay safe at high speed?",a:["Gentle curves, strong brakes and signals","Driving on regular city streets","Making sudden sharp turns"],page:2},
    {q:"When did the first Shinkansen open?",a:["In 1964","In 1903","In 2020"],page:0}]},

{ id:"oceanflight", topic:"history", emoji:"✈️", title:"The Plane That Flew Across the Ocean Alone", hook:"No radio, no co-pilot, and 33 hours without stopping!", tags:["airplanes","flying","speed","records","history"],
  alt:"A small silver single-engine airplane flying over the dark blue Atlantic Ocean",
  pages:[
    ["One Brave Pilot","In 1927, Charles Lindbergh wanted to fly nonstop from New York to Paris. Nobody had done it alone before. He picked a small silver plane called the {Spirit of St. Louis|the airplane Lindbergh flew across the Atlantic}. He took out extra weight, even a radio and a parachute, so the plane could carry more fuel."],
    ["33 Hours in the Air","The flight took about 33 and a half hours and covered roughly 3,600 miles. That is like driving across the United States and back again without a break! Lindbergh sat in a tiny cockpit with a small window. He had sandwiches and water, and he had to stay awake to keep the plane steady over the dark ocean."],
    ["Finding Paris","After a full night and another day, he spotted land and then the Eiffel Tower. He landed at an airport near Paris, where a huge crowd rushed to cheer. The plane had barely any {fuel|the special liquid that gives an engine its power} left. His {solo|done all by yourself} nonstop flight made him famous around the world and showed that long-distance flying could work."],
    ["Why Weight Matters","Taking out the radio made the plane lighter, and lighter planes need less power to stay up. Every extra pound costs fuel. That is still true for airplanes today, and it is one reason engineers love strong, light materials. Sometimes the smartest move is to pack less!"]],
  wow:"Lindbergh's flight was so long that he flew through a snowstorm, over icebergs, and past fishing boats without ever seeing Paris until the very end.",
  quiz:[
    {q:"Why did Lindbergh remove the radio from his plane?",a:["To make the plane lighter so it could carry more fuel","Because radios did not exist yet","To make the plane louder"],page:0},
    {q:"About how long did the flight take?",a:["About 33 and a half hours","About 3 hours","About 3 days and 3 nights"],page:1},
    {q:"What did Lindbergh see when he reached Paris?",a:["The Eiffel Tower","A giant whale","A red monster truck"],page:2}]},

{ id:"speedboat", topic:"cars", emoji:"🚤", title:"The Boat That Skims on Top of the Water", hook:"It does not plow through the waves. It rides on top of them!", tags:["boats","water","speed","speed records","fast machines"],
  alt:"A bright red hydroplane speedboat skimming across blue water with a spray behind it",
  pages:[
    ["Not Like a Cargo Ship","A big ship pushes through the water like a plow. That makes huge waves and slows it down. A {hydroplane|a fast boat built to skim the water} is shaped very differently. Its flat bottom is wide at the back and lifts up as it speeds along. Instead of pushing water aside, it bounces over the surface."],
    ["Riding on Air","Once a hydroplane goes fast enough, its {hull|the body of a boat} rises almost out of the water. Only a small strip touches the waves, and some of the boat is riding on a thin cushion of air. Less water touching the boat means less drag. That is how these boats reach astonishing speed."],
    ["Hold On Tight","Fast boats turn carefully. If a hydroplane turns too sharply at high speed, it can flip or slide sideways, called a {spinout|when a boat spins out of control}. Drivers wear helmets and safety gear, and they practice reading the water. A small chop can feel like a giant bump when you are skimming along."],
    ["Land and Water Speed","People once raced fast cars on dry lake beds and fast boats on calm lakes, trying to beat speed records on both. The same big idea helped both: make the shape smooth, cut down friction, and add power. Whether it has wheels or a propeller, a fast machine is always fighting drag."]],
  wow:"Hydroplane racing boats can top 150 miles an hour on the water, faster than many cars on the highway.",
  quiz:[
    {q:"How does a hydroplane go so fast?",a:["It lifts up and skims the water with very little touching it","It digs deep under the waves","It has giant truck wheels"],page:1},
    {q:"What is a spinout?",a:["When the boat spins out of control","When the boat turns into a plane","When the motor stops quietly"],page:2},
    {q:"What do fast boats and fast cars both try to reduce?",a:["Drag from air or water","The size of the driver","The color of the paint"],page:3}]},

{ id:"digger", topic:"cars", emoji:"🚜", title:"The Giant Digger That Moves a Mountain", hook:"One bucket bites more dirt than a whole line of trucks!", tags:["construction","machines","trucks","engineering","cars"],
  alt:"A giant yellow bucket-wheel excavator digging earth beside a row of huge dump trucks",
  pages:[
    ["A Bucket Bigger Than a Room","Some construction machines are as tall as a building. A {bucket-wheel excavator|a giant digger with a spinning wheel of buckets} has a huge circle of steel buckets at the end of a long arm. As the wheel turns, each bucket scoops up dirt and dumps it onto a belt. Chomp, chomp, chomp, all day long."],
    ["Stronger Than Muscles","A regular digger uses {hydraulics|powerful arms pushed by squeezed oil} to lift its heavy bucket. A pump pushes oil into a tube, and the oil shoves a metal piston out with enormous force. That is how one machine can lift rocks heavier than an elephant. Tracks, instead of wheels, spread the weight so it does not sink into soft mud."],
    ["The Dirt Highway","The dug-up dirt rides along a moving {conveyor belt|a belt that carries things from one place to another} and into gigantic dump trucks. Some of those trucks are as tall as a two-story house and can carry hundreds of tonnes of rock. They rumble off to build roads, walls and dams."],
    ["Built to Last","Giant diggers work at open-pit mines, moving mountains of earth to reach useful rocks and minerals below. One famous machine in Germany, Bagger 288, is longer than two football fields. It moves slowly, but it never gets tired and it can shift more dirt in a day than thousands of shovels."]],
  wow:"Bagger 288 weighs about 13,500 tonnes and is taller than a 20-story building.",
  quiz:[
    {q:"What pushes the powerful arms of a hydraulic digger?",a:["Squeezed oil pushing a piston","Lots of tiny springs","Wind blowing in a tube"],page:1},
    {q:"Why do many giant diggers have tracks instead of wheels?",a:["Tracks spread the weight so they do not sink","Tracks make them fly","Tracks are made of feathers"],page:1},
    {q:"How does a bucket-wheel excavator keep digging?",a:["Its spinning wheel of buckets scoops dirt one after another","It waits for a person with a shovel","It sucks up dirt with a straw"],page:0}]},

{ id:"mars_wheels", topic:"cars", emoji:"🛞", title:"The Six Wheels That Climb on Mars", hook:"There are no roads on Mars. So how does a robot car roll over rocks?", tags:["space","robots","cars","science","moon"],
  alt:"A six-wheeled Mars rover with curved metal wheel treads rolling over red rocky ground",
  pages:[
    ["A Car Far, Far Away","Mars is a dusty red planet millions of miles from Earth. Robot cars called {rovers|robot vehicles that explore another world} drive there for us. Curiosity and Perseverance each have six wheels, no driver, and cameras for eyes. They get their power from a radioisotope generator, so they can keep going even on dusty days."],
    ["Wheels With Ribs","Each wheel is made of light metal, not rubber. Rubber would crack in the freezing cold and sharp rocks. Instead, the wheels have curved metal ribs, like tiny teeth, to grip loose sand and gravel. Engineers tested them on Earth in fake Mars dirt before sending them into space."],
    ["A Six-Legged Trick","How does a rover climb over a rock without tipping over? Its wheels sit on arm-like legs called a {rocker-bogie suspension|a hinged system that lets every wheel touch the ground}. One side can rise while the other stays low. It is a bit like a six-legged bug walking over a bumpy garden. Every wheel keeps its grip."],
    ["Slow and Steady","Mars rovers drive slowly, often just a few inches each second. They stop to take pictures and scan rocks with lasers and cameras. Perseverance even has a tiny helicopter drone that can fly in the thin air. Slow driving keeps the rover safe, and every new rock tells a story about ancient Mars."]],
  wow:"Perseverance's wheels leave a special zigzag pattern in the red dust, so scientists can trace exactly where the rover has driven.",
  quiz:[
    {q:"Why are Mars rover wheels made of metal ribs instead of rubber?",a:["Rubber would crack in the cold and on sharp rocks","Metal wheels are softer","Rubber floats away on Mars"],page:1},
    {q:"What keeps all six rover wheels on bumpy ground?",a:["A rocker-bogie suspension","A giant parachute","A smooth paved road"],page:2},
    {q:"Why do Mars rovers drive slowly?",a:["To stay safe while exploring and scanning rocks","Because they run out of music","To race the helicopter"],page:3}]},

{ id:"rally", topic:"cars", emoji:"🗺️", title:"The Rally Car and the Co-Driver With a Notebook", hook:"The driver cannot see the next corner. The co-driver can!", tags:["cars","racing","teamwork","maps","speed"],
  alt:"A rally car speeding along a narrow dirt road with a co-driver holding a notebook",
  pages:[
    ["Two Seats, One Team","A rally race is not run on a smooth oval track. It zooms along dirt roads, gravel, snow and narrow mountain lanes. And the car has two people inside. The driver steers and uses the pedals. The {co-driver|the helper who reads directions in a rally car} reads notes aloud from a notebook. They win or lose together."],
    ["Pacenotes at Full Speed","Before the race, the co-driver writes down {pacenotes|short notes that describe every turn and bump}. A note might say, \"Left three, crest, then tight right!\" The number tells how sharp the turn is. During the race, the driver listens and trusts the notes, even when a corner is hidden behind a hill or a cloud of dust."],
    ["Blind Corners","At 80 miles an hour on a dirt road, you cannot wait until you see a corner to turn. There would be no time! The co-driver gives the warning from 100 or 200 yards away. Good timing is everything. Too early or too late can send the car into a ditch, so the team practices until their voices and hands work like clockwork."],
    ["More Than Fast","Rally is a team sport with a clock. Cars start one at a time and race against the {stopwatch|a clock that measures each run to the second}. The fastest total time wins. Many famous rally drivers say their co-driver is half the reason they win. Fast car, sharp ears, and a good notebook!"]],
  wow:"Rally cars take a spare tire, a jack and repair tools because races run far from a pit crew.",
  quiz:[
    {q:"What does a rally co-driver do?",a:["Reads notes about the road aloud","Changes the engine oil while driving","Steers the car in every corner"],page:0},
    {q:"Why does the driver need warnings from far away?",a:["Corners can be hidden and there is little time to react","The driver cannot see out the window","The road is always straight"],page:2},
    {q:"How is a rally race scored?",a:["By the fastest total time","By the loudest engine","By how many cones get knocked over"],page:3}]},

{ id:"seatbelt", topic:"cars", emoji:"🛡️", title:"The Seatbelt and the Dummy Who Saved Lives", hook:"A gentle strap and a pretend person made cars much safer.", tags:["cars","safety","science","teamwork","inventors"],
  alt:"A friendly crash-test dummy buckled into the front seat of a car with a three-point belt",
  pages:[
    ["A Simple Genius Idea","In 1959, a Volvo engineer named Nils Bohlin invented the {three-point seatbelt|a safety belt that crosses your chest and lap}. Before that, many belts went only across the waist, or were missing altogether. Bohlin's belt spread a sudden stop across the strong parts of your body. Volvo shared the idea freely so other carmakers could use it too."],
    ["Meet the Test Dummy","How do engineers know a belt works? They use a {crash-test dummy|a pretend person built to act like a human body in a crash}. It has a metal skeleton, a rubber skin and sensors inside its head, chest and legs. Engineers send it riding in a test car into a safe barrier and study the numbers. The dummy never cries, but it teaches a lot."],
    ["What Happens in a Stop","If a car stops suddenly, your body wants to keep moving forward. That is {inertia|how moving things try to keep moving}. The seatbelt holds you back and stretches just a little to spread out the push. Air bags can help too, but the belt does the first and biggest job. That is why every rider buckles up, even in the back seat."],
    ["A Safety Hero","Thanks to seatbelts, safer roads and better car design, far fewer people are hurt in crashes than decades ago. Crash-test dummies have also helped design better seats, headrests and children's car seats. Sometimes the quietest hero is a strap of cloth and a very patient pretend person."]],
  wow:"Volvo chose not to keep the three-point seatbelt patent to itself, so every car company could make the lifesaving belt.",
  quiz:[
    {q:"Who invented the three-point seatbelt?",a:["Nils Bohlin","The crash-test dummy","A race car driver"],page:0},
    {q:"What is a crash-test dummy used for?",a:["To measure what happens to a body in a test crash","To practice driving on ice","To hold the door closed"],page:1},
    {q:"Why does a seatbelt help in a sudden stop?",a:["It holds your body back and spreads out the force","It makes the car fly","It turns off the engine automatically"],page:2}]},

{ id:"roadsbridges", topic:"cars", emoji:"🌉", title:"How a Bridge Holds Up a Racing Car", hook:"Tall towers, giant cables and a road that gets to wiggle!", tags:["roads","bridges","engineering","construction","cars"],
  alt:"A red suspension bridge with tall towers and cables carrying cars over a blue bay",
  pages:[
    ["A Road in the Sky","Imagine driving across a huge bay with water far below. A bridge is a road held up by clever shapes. An {arch bridge|bridge shaped like a curved rainbow} pushes its weight out to the sides. A {truss bridge|bridge made of strong triangles} uses triangles because they do not bend easily. Triangles are a builder's best friend."],
    ["Hanging From Cables","For the longest spans, builders use a {suspension bridge|a bridge whose road hangs from thick cables over tall towers}. The cables run over the tops of towers and down into giant anchors in the ground. Thin vertical cables hold up the road. The Golden Gate Bridge in San Francisco uses this trick, and its towers are taller than a 50-story building."],
    ["Layers Under Your Tires","The road on top is not one slab. Workers build layers: packed rock, gravel, and a smooth dark top called {asphalt|a black road surface made from tiny stones and sticky tar}. The layers spread out the weight of every car and truck so the ground below does not squash. Good drainage keeps puddles from forming."],
    ["Let It Wiggle","Bridges grow a little in hot sun and shrink in cold weather. So builders leave small gaps called {expansion joints|little spaces that let a bridge change size safely}. Wind can make a long bridge sway too, so engineers test designs in wind tunnels. That is how a bridge can carry racing cars, school buses and trucks for decades."]],
  wow:"The cables in a big suspension bridge are made of thousands of separate steel wires twisted together, each one as thick as a pencil.",
  quiz:[
    {q:"Why do builders use triangles in a truss bridge?",a:["Triangles are strong and do not bend easily","Triangles are lighter than air","Triangles make the road shiny"],page:0},
    {q:"What holds up the road on a suspension bridge?",a:["Thick cables over tall towers","Giant balloons underneath","Wooden legs in the water"],page:1},
    {q:"Why are there little gaps called expansion joints in a bridge?",a:["So the bridge can grow and shrink with the temperature","So cars can jump higher","So rain can fall through the road"],page:3}]},

{ id:"fastest_dino", topic:"beasts", emoji:"🦤", title:"The Dinosaur That Ran Like a Racehorse", hook:"Long legs, hollow bones and a tail for balance. Meet the speedster of the dinosaur world!", tags:["dinosaurs","animals","speed","science"],
  alt:"A slender ostrich-like dinosaur running fast across a sunny prehistoric plain",
  pages:[
    ["Not All Dinosaurs Were Slow","When you picture a dinosaur, you might think of a huge, lumbering giant. But some dinosaurs were built like runners! {Gallimimus|a fast, bird-like dinosaur whose name means chicken mimic} had long, thin legs and a small head. Scientists think it could run about 30 miles an hour, close to a fast racehorse."],
    ["Light as a Bird","How did a dinosaur run so fast? Its bones were {hollow|having air spaces inside instead of being solid}, a bit like a bird's bones today. Hollow bones are strong but much lighter. Less weight to carry means each long stride can cover more ground. Gallimimus also had a long neck to peek over plants and spot danger."],
    ["The Tail Steers","A running animal needs balance. Gallimimus held its long stiff tail straight out behind it, like a counterweight on a seesaw. When it turned quickly, the tail helped keep it from tipping over. Its feet had three toes with clawed tips to grip the ground, a little like a tiny track shoe."],
    ["Built for the Sprint","Gallimimus probably ate plants and small creatures, and it used speed to stay out of trouble instead of fighting big predators. Fossils of its kin have been found in the Gobi Desert in Mongolia. Imagine seeing a flock of these speedy dinosaurs sprinting across the dust!"]],
  wow:"Gallimimus was discovered in the 1970s in Mongolia, and its name means \"chicken mimic\" even though it was much taller than a chicken.",
  quiz:[
    {q:"What helped Gallimimus run fast?",a:["Long legs and hollow, light bones","A very heavy shell","Tiny short feet"],page:1},
    {q:"What did Gallimimus use its long tail for?",a:["Balance while running and turning","Digging deep holes","Carrying its eggs"],page:2},
    {q:"About how fast could Gallimimus run?",a:["About 30 miles an hour","About 3 miles an hour","About 300 miles an hour"],page:0}]},

{ id:"robotarm", topic:"space", emoji:"🦾", title:"The Giant Robot Arm That Catches Spaceships", hook:"Up on the space station, a 57-foot arm grabs cargo ships with a giant metal hand.", tags:["robots","space","machines","engineering"],
  alt:"A long white robotic arm reaching out to grab a cargo spacecraft above Earth",
  pages:[
    ["A Helper in Orbit","High above Earth, astronauts live and work on the International Space Station. Outside floats a huge robot arm called {Canadarm2|the Canadian-built robot arm on the space station}. It is about 57 feet long, longer than a big school bus, and it was built in Canada. It can bend at joints like an elbow and a wrist."],
    ["A Giant Game of Catch","Supply ships bring food, tools and science gear to the station. Sometimes Canadarm2 reaches out and {grapples|grabs and holds onto} a cargo ship as it floats close by. At the end of the arm is a special {grappling fixture|a metal ring that locks onto a matching target}. Click! The ship is caught and pulled in safely."],
    ["A Moving Workbench","The arm can also move heavy equipment around outside and help astronauts during spacewalks. An astronaut can ride on the end of the arm, like a bucket on a crane, to reach a tricky spot. Cameras on the arm let the crew see exactly what they are doing from inside."],
    ["Practice on Earth","Before anything goes to space, crews practice with a pretend arm and a water tank that makes them feel weightless. Moving slowly is super important: in space, a heavy object keeps drifting until something stops it. Strong metal, careful hands and lots of practice make the arm one of the station's best helpers."]],
  wow:"Canadarm2 is so strong it can move a loaded cargo module weighing more than 100,000 pounds in space.",
  quiz:[
    {q:"What does Canadarm2 catch when a supply ship arrives?",a:["The ship with a grappling fixture","A falling star","A lightning bolt"],page:1},
    {q:"How long is Canadarm2?",a:["About 57 feet","About 5 feet","About 500 feet"],page:0},
    {q:"Why must astronauts move the arm slowly?",a:["Heavy objects keep drifting in space until stopped","Slow moves use less electricity","The arm has no cameras"],page:3}]},

{ id:"scooter_mystery", topic:"fun", emoji:"🛴", title:"The Mystery of the Midnight Scooter", hook:"Sam's red scooter vanished from the porch. Then came mud, glitter and a jingle!", tags:["mystery","funny","bicycles","cars"],
  alt:"A drawing of a kid detective with a flashlight finding a red scooter at a nighttime parade",
  pages:[
    ["Gone From the Porch","Sam loved his red scooter. It was fast, it clicked when it rolled, and it had a sticker of a rocket on the side. One evening he left it by the front door. Next morning? Nothing! Only two thin lines in the mud where the wheels had been. \"A mystery!\" said Sam. He grabbed his {magnifying glass|a round glass that makes tiny things look bigger}."],
    ["Three Weird Clues","The mud tracks led down the sidewalk, then stopped at a patch of blue glitter. Clue two: a single feather, bright yellow. Clue three came from around the corner. Jingle, jingle, jingle! It sounded like a bicycle bell, but Sam's scooter did not have a bell. He wrote it all in his {notebook|a little book for notes}."],
    ["Follow the Jingle","Sam followed the jingle to the park. There was a string of paper flags, a table with a cake, and a very confused {parade|a happy line of people and decorations moving together}. Right in the middle sat his red scooter, covered in glitter, carrying a giant pink birthday cake on the seat! The yellow feather was from a party hat. And the jingle? A tiny bell taped to the handlebar."],
    ["The Best Surprise","Out popped Sam's sister and a dozen friends. \"Surprise!\" they yelled. It was Sam's birthday party, and they needed a fast way to roll the cake across the park without dropping it. His scooter was the {VIP|the most important guest} of the day. Sam laughed, shared the cake, and then rode his glittery scooter home with the bell still jingling."]],
  wow:"Real detectives look for tiny clues like footprints, fibers and tire tracks, just like Sam did in this made-up mystery!",
  quiz:[
    {q:"What was the first clue Sam found?",a:["Two thin wheel lines in the mud","A broken window","A note from a ghost"],page:0},
    {q:"What was making the jingle sound?",a:["A tiny bell taped to the scooter","A loose skateboard wheel","A robot dog"],page:2},
    {q:"Why did they borrow the scooter?",a:["To roll the birthday cake across the park","To race against a train","To hide it from Sam forever"],page:2}]}
);
