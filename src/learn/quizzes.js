// Quiz per lesson. `a` is the index of the right option; `why` is shown after answering.
export const QUIZZES = {
  'water-journey': [
    { q: 'Which order does water follow?', o: ['Source, pumping, treatment, customers, storage', 'Source, treatment, pumping, storage, distribution, customers', 'Storage, treatment, source, distribution, customers', 'Treatment, source, storage, pumping, customers'], a: 1, why: 'Water is cleaned near the source, pumped up to reservoirs, and then flows out through the distribution pipes.' },
    { q: 'A pumping station stops, but customers notice nothing for three hours. Why?', o: ['The treatment plant feeds them directly', 'Demand stops when pumps stop', 'The reservoir keeps supplying them', 'Leaks close by themselves'], a: 2, why: 'Storage covers the gap. Once the reservoir runs low, pressure falls.' },
    { q: 'What makes a digital twin different from a drawing of the network?', o: ['It is kept in step with the real system using measurements', 'It is always in 3D', 'It only shows the pipes', 'It replaces the operators'], a: 0, why: 'The link to measurements lets it show what should be happening now and test what would happen next.' },
    { q: 'What usually gives the pressure at a customer’s tap in this network?', o: ['The chlorine in the water', 'The treatment plant’s filters', 'The size of the tap', 'The height of the reservoir above the customer'], a: 3, why: 'Reservoirs stand on high ground, and gravity does the rest.' },
  ],
  treatment: [
    { q: 'Why is water filtered before it is chlorinated?', o: ['Filters remove chlorine', 'Particles can shield microbes from chlorine', 'Chlorine only works in cold water', 'It makes the water taste sweeter'], a: 1, why: 'Microbes hidden in or behind particles can survive, so clear the water first.' },
    { q: 'What does a coagulant do?', o: ['Kills bacteria', 'Raises the pressure', 'Softens the water', 'Makes tiny particles stick together so that they can settle'], a: 3, why: 'It cancels the charge that keeps particles apart, so they clump into floc.' },
    { q: 'Free chlorine is 0.8 mg/L and contact time is 30 minutes. What is CT?', o: ['24 mg·min/L', '0.027 mg·min/L', '30.8 mg·min/L', '37.5 mg·min/L'], a: 0, why: 'CT = 0.8 × 30 = 24 mg·min/L.' },
    { q: 'Heavy rain makes the river much cloudier. What should the plant do first?', o: ['Turn off the filters', 'Stop adding chlorine', 'Test the water and adjust the coagulant dose', 'Pump faster'], a: 2, why: 'More particles need a different dose. A jar test on the actual water shows how much.' },
  ],
  storage: [
    { q: 'Inflow is 3,000 m³/h and outflow is 4,000 m³/h. What happens to a tank in 5 hours?', o: ['It gains 5,000 m³', 'It loses 1,000 m³', 'It loses 5,000 m³', 'It does not change'], a: 2, why: 'The shortfall is 1,000 m³/h, and 1,000 × 5 = 5,000 m³.' },
    { q: 'A tank holds 12,000 m³. Outflow is 2,000 m³/h more than inflow. How long will it last?', o: ['6 hours', '2 hours', '12 hours', '24 hours'], a: 0, why: '12,000 ÷ 2,000 = 6 hours.' },
    { q: 'When do service reservoirs normally fill up?', o: ['During the morning peak', 'At night, when demand is low', 'Only when it rains', 'When pressure is lowest'], a: 1, why: 'Pumps deliver more than people use at night, so the level rises.' },
    { q: 'Why not keep every tank completely full all the time?', o: ['Full tanks have no pressure', 'Pumps cannot stop', 'Full tanks leak less', 'Water that is not renewed loses its chlorine and quality drops'], a: 3, why: 'Letting the level fall and rise each day keeps the water fresh.' },
  ],
  pipes: [
    { q: 'Flow in a pipe doubles. By about how much does friction loss rise?', o: ['2 times', '3.6 times', '8 times', '29 times'], a: 1, why: 'Loss follows flow to the power 1.852, and 2^1.852 is about 3.6.' },
    { q: 'Which change cuts friction loss the most?', o: ['Doubling the diameter', 'Halving the length', 'Halving the flow', 'Making the pipe 10 % smoother'], a: 0, why: 'Diameter has a power of 4.87, so doubling it cuts loss about 29 times. Halving flow cuts it 3.6 times and halving length only 2 times.' },
    { q: 'Head loss is 0.5 m per kilometre. What is it over 40 km?', o: ['80 m', '4 m', '40.5 m', '20 m'], a: 3, why: 'Loss grows in step with length: 0.5 × 40 = 20 m.' },
    { q: 'An iron main has become rough inside. What happens to C and head loss?', o: ['C rises and loss falls', 'C rises and loss rises', 'C falls and loss rises', 'Neither changes'], a: 2, why: 'A lower C means a rougher pipe, and a rougher pipe loses more head.' },
  ],
  pumps: [
    { q: 'What is the operating point of a pump?', o: ['The flow printed on its label', 'Its highest possible head', 'Its lowest possible speed', 'Where the pump curve crosses the system curve'], a: 3, why: 'It is the only point where what the pump gives equals what the pipeline needs.' },
    { q: 'You start a second identical pump on a long pipeline. The flow will', o: ['rise, but by less than double', 'exactly double', 'stay the same', 'fall by half'], a: 0, why: 'More flow means more friction, so each pump delivers less than it did alone.' },
    { q: 'By the affinity laws, power at 90 % speed is about', o: ['90 %', '81 %', '73 %', '50 %'], a: 2, why: 'Power follows speed cubed: 0.9³ = 0.73.' },
    { q: 'What does running far from the best efficiency point cause?', o: ['Cleaner water', 'More energy use, vibration and wear', 'Lower static lift', 'Higher pump efficiency'], a: 1, why: 'Energy that does not lift water becomes heat, noise and vibration.' },
  ],
  pressure: [
    { q: 'Reservoir level is 90 m, head loss is 20 m and the ground is at 30 m. What is the pressure?', o: ['60 m', '70 m', '40 m', '140 m'], a: 2, why: '90 − 20 − 30 = 40 m.' },
    { q: 'About how many bar is 30 m of water?', o: ['3 bar', '30 bar', '0.3 bar', '300 bar'], a: 0, why: '10 m of water is about 1 bar.' },
    { q: 'Why is pressure lower at 07:00 than at 03:00?', o: ['Water is colder', 'The reservoir is moved', 'Pumps always stop in the morning', 'Higher flow causes more friction loss'], a: 3, why: 'Demand peaks in the morning. More flow means more head lost on the way.' },
    { q: 'Where is the pressure logger of a district usually placed?', o: ['At the reservoir', 'At its worst point, often the highest or furthest', 'At the busiest tap', 'Anywhere, it makes no difference'], a: 1, why: 'If the worst point is fine, every other customer in the district is too.' },
  ],
  energy: [
    { q: 'A system uses 6,000 kWh to deliver 10,000 m³. What is its energy intensity?', o: ['1.67 kWh/m³', '0.60 kWh/m³', '6.0 kWh/m³', '60 kWh/m³'], a: 1, why: '6,000 ÷ 10,000 = 0.60 kWh/m³.' },
    { q: 'Leakage rises while pumping stays the same. What happens to kWh per m³ delivered?', o: ['It rises', 'It falls', 'It stays the same', 'It becomes zero'], a: 0, why: 'The same energy is now shared among fewer cubic metres that reach customers.' },
    { q: 'What does moving pumping from the evening to the night mainly reduce?', o: ['The volume of water used', 'Static lift', 'Leakage', 'The electricity bill'], a: 3, why: 'Night electricity is cheaper. The water still has to be lifted, so the energy is similar.' },
    { q: 'Station A uses 0.7 kWh/m³ to lift 200 m. Station B uses 0.4 kWh/m³ to lift 80 m. Which is more efficient?', o: ['B, because 0.4 is smaller', 'They are equal', 'A, because it uses less energy per metre of lift', 'There is no way to tell'], a: 2, why: 'A uses 0.35 kWh per m³ for each 100 m and B uses 0.50. Compare lift for lift.' },
  ],
  leakage: [
    { q: 'A utility supplies 100,000 m³ and bills 70,000 m³. What is its NRW?', o: ['70 %', '43 %', '7 %', '30 %'], a: 3, why: '(100,000 − 70,000) ÷ 100,000 = 30 %.' },
    { q: 'A customer’s meter reads too low. What kind of loss is that?', o: ['Real loss', 'Apparent loss', 'Head loss', 'No loss'], a: 1, why: 'The water was used but not billed. Nothing physically leaked.' },
    { q: 'Which leak loses the most water?', o: ['20 m³/h for 200 hours', '200 m³/h for 10 hours', '300 m³/h for 5 hours', '100 m³/h for 24 hours'], a: 0, why: '20 × 200 = 4,000 m³. The others lose 2,000, 1,500 and 2,400 m³.' },
    { q: 'Why measure the flow into a district at about 03:00?', o: ['Pumps are off', 'Water is coldest', 'People use little, so most of the flow is leakage', 'Meters only work at night'], a: 2, why: 'With almost no real use, what is left stands out as leakage.' },
  ],
  demand: [
    { q: '50,000 people use 96 litres a day each. What is the average demand?', o: ['200 m³/h', '4,800 m³/h', '96 m³/h', '2,000 m³/h'], a: 0, why: '50,000 × 96 = 4,800,000 L = 4,800 m³ a day, and ÷ 24 = 200 m³/h.' },
    { q: 'Average demand is 400 m³/h and the peak factor is 1.5. What is the peak demand?', o: ['267 m³/h', '401.5 m³/h', '600 m³/h', '800 m³/h'], a: 2, why: '400 × 1.5 = 600 m³/h.' },
    { q: 'Which decision needs a long-term plan rather than a short-term forecast?', o: ['How many pumps to run tonight', 'When to refill a tank', 'How to handle a hot weekend', 'When to build a new treatment works'], a: 3, why: 'New works take years to plan, fund and build.' },
    { q: 'How can cutting leakage delay building a new plant?', o: ['It lowers population growth', 'It frees water that is already being treated', 'It raises the peak factor', 'It makes rivers bigger'], a: 1, why: 'Water saved from leaks can serve new customers with the plants you already have.' },
  ],
  'digital-twins': [
    { q: 'A district’s residual has stayed at +80 m³/h since noon. What is the most likely cause?', o: ['Normal meter noise', 'The twin is switched off', 'A new leak or some other use the twin does not know about', 'Demand has fallen'], a: 2, why: 'Noise goes up and down. A steady positive residual means more water is going in than expected.' },
    { q: 'What happens if you set the alarm limit very low?', o: ['You catch small leaks but get more false alarms', 'You miss every leak', 'Meters become more accurate', 'Leaks repair faster'], a: 0, why: 'The limit starts to react to noise. Choosing it is always a trade-off.' },
    { q: 'What is the baseline run for?', o: ['To make the simulation faster', 'To show the network without your change, for a fair comparison', 'To repair leaks', 'To train the operators'], a: 1, why: 'Without it you cannot tell what your scenario caused.' },
    { q: 'During a long power cut NRW falls from 20 % to 18 %. What should you conclude?', o: ['The leaks were repaired', 'Power cuts are good for the network', 'The meters are broken', 'Pressure collapsed, so less leaked, while customers also went without'], a: 3, why: 'Check unserved demand before celebrating one good figure.' },
  ],
};
