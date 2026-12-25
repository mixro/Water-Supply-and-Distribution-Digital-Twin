// Lesson content. Each lesson: objectives, sections (text + optional interactive model),
// readings from the live twin, the page to explore, and the takeaways.
import { headloss, velocity, hydraulicPowerKw, electricalPowerKw } from '../sim/hydraulics.js';
import { byId, zones, plants, DIURNAL } from '../sim/network.js';
import { Eq, Example, Practice } from './parts.jsx';
import {
  JourneyModel, TreatmentModel, TankModel, PipeModel, PumpModel, PressureModel, EnergyModel, LeakageModel, DemandModel, DetectionModel,
} from './models.jsx';
import { f0, f1, f2, compact } from '../utils/format.js';

const trunk = byId['PL-01'];
const TRUNK_Q = 11000;
const trunkLoss = headloss(TRUNK_Q, trunk.diameter, trunk.length, trunk.C);
const population = zones.reduce((a, z) => a + z.population, 0);
const capacity = plants.reduce((a, p) => a + p.capacityM3d, 0);

export const MODULES = [
  { id: 'path', title: 'From river to tap', text: 'What the system is made of and what each part does.' },
  { id: 'hydraulics', title: 'How water moves', text: 'The physics of pipes, pumps and pressure.' },
  { id: 'operations', title: 'Running the network well', text: 'Energy, losses, demand and the digital twin itself.' },
];

export const LESSONS = [
  {
    id: 'water-journey', module: 'path', level: 'Beginner', minutes: 10, icon: 'zone', page: '/network', pageLabel: 'Network Twin',
    title: 'The journey of water',
    summary: 'Follow one drop from the river to a kitchen tap, and meet the digital twin.',
    objectives: ['Name the six stages of a water supply system in order', 'Explain what each stage adds', 'Say what a digital twin is and what it is for'],
    live: (s) => [['Produced', f0(s.totals.production), 'm³/h'], ['Reaching customers', f0(s.totals.consumption), 'm³/h'], ['Lost on the way', f0(s.totals.losses), 'm³/h']],
    look: 'Watch the moving droplets. Faster droplets mean faster water, and more droplets mean more flow. Click any asset to see what it is doing.',
    sections: [
      { title: 'Six stages, one system', body: <>
        <p>A city’s water usually starts far from the people who drink it. In this network the main river works are more than 50 km from the city, so water has to be cleaned, lifted, carried, stored and shared out before anyone can open a tap.</p>
        <p>Choose each stage to see its job. The figure underneath is live from the simulated network.</p>
        <JourneyModel />
      </> },
      { title: 'The stages depend on each other', body: <>
        <p>The system works as a chain. If a pumping station stops, the plant behind it has nowhere to send water and the reservoir ahead of it starts to empty. Customers may notice nothing for hours, because the reservoir is still feeding them. Then the pressure drops in every district it feeds.</p>
        <Practice>Operators watch reservoir levels closely for this reason. A falling level is an early warning, and it often gives hours to act before customers are affected.</Practice>
      </> },
      { title: 'What is a digital twin?', body: <>
        <p>A <strong>digital twin</strong> is a computer model of a real system that is kept in step with it using measurements. It does two things that a drawing or a report cannot:</p>
        <ul>
          <li>It shows what <strong>should</strong> be happening, so a difference from the real reading points to a fault.</li>
          <li>It lets you test a decision safely before trying it on the real network.</li>
        </ul>
        <p>This site is a teaching twin. It has no real network behind it, so the measurements are simulated too. The model serves {f1(population / 1e6)} million people from four treatment sites.</p>
      </> },
    ],
    takeaways: ['Source, treatment, pumping, storage, distribution, customer.', 'Storage buys time when something upstream fails.', 'A digital twin compares expected with measured, and lets you test ideas safely.'],
  },
  {
    id: 'treatment', module: 'path', level: 'Beginner', minutes: 12, icon: 'plant', page: '/plants', pageLabel: 'Treatment Plants',
    title: 'Making water safe',
    summary: 'Coagulation, settling, filtration and chlorination, and why the order matters.',
    objectives: ['Describe the main steps of conventional treatment', 'Explain why water must be clear before it is chlorinated', 'Calculate a simple chlorine contact value'],
    live: (s) => [['River cloudiness', f0(s.plants['WTP-RC'].rawTurbidity), 'NTU'], ['After treatment', f2(s.plants['WTP-RC'].turbidity), 'NTU'], ['Chlorine', f2(s.plants['WTP-RC'].chlorine), 'mg/L']],
    look: 'Compare Ruvu Chini, which treats river water, with the Kimbiji wellfield, which treats groundwater. Which steps does groundwater not need, and why?',
    sections: [
      { title: 'Step by step', body: <>
        <ol>
          <li><strong>Coagulation.</strong> A chemical such as alum is mixed in. It cancels the electric charge that keeps tiny particles apart.</li>
          <li><strong>Flocculation.</strong> Slow stirring lets the particles stick together into larger clumps called floc.</li>
          <li><strong>Sedimentation.</strong> The heavy floc sinks in large, calm tanks.</li>
          <li><strong>Filtration.</strong> Sand filters catch what did not settle.</li>
          <li><strong>Disinfection.</strong> Chlorine kills the remaining microbes, and a little is left in the water to protect it in the pipes.</li>
        </ol>
      </> },
      { title: 'Measuring clarity', body: <>
        <p>Cloudiness is called <strong>turbidity</strong> and measured in NTU. River water can go from tens to hundreds of NTU after heavy rain. Water should be below about 1 NTU before chlorination, because microbes can hide inside particles where chlorine cannot reach them.</p>
      </> },
      { title: 'Chlorine needs strength and time', body: <>
        <p>Killing microbes depends on the concentration of free chlorine, C, and the contact time, t. Engineers multiply them:</p>
        <Eq>CT = C × t  (mg·min/L)</Eq>
        <Example>World Health Organization guidance is at least 0.5 mg/L of free chlorine after at least 30 minutes, at a pH below 8. That gives CT = 0.5 × 30 = 15 mg·min/L.</Example>
        <TreatmentModel />
      </> },
    ],
    takeaways: ['Remove particles first, then disinfect.', 'Aim for less than 1 NTU before chlorination.', 'Dirtier river water needs more coagulant, so storms make treatment harder and dearer.'],
  },
  {
    id: 'storage', module: 'path', level: 'Beginner', minutes: 10, icon: 'reservoir', page: '/reservoirs', pageLabel: 'Reservoirs & Tanks',
    title: 'Why we store water',
    summary: 'Reservoirs balance steady pumping against demand that rises and falls all day.',
    objectives: ['Give three reasons for storing treated water', 'Use a mass balance to predict a tank level', 'Estimate how long a tank will last'],
    live: (s) => [['Storage in use', f0((s.totals.storage / s.totals.storageCap) * 100), '%'], ['Chuo Kikuu in', f0(s.reservoirs['R-UNI'].inflow), 'm³/h'], ['Chuo Kikuu out', f0(s.reservoirs['R-UNI'].outflow), 'm³/h']],
    look: 'Set the clock to 1 h/s in the top bar and watch the levels for two days. When do the tanks fill, and when do they empty?',
    sections: [
      { title: 'Three jobs', body: <>
        <ul>
          <li><strong>Balancing.</strong> Pumps like to run steadily. People do not. Storage absorbs the difference.</li>
          <li><strong>Security.</strong> Stored water keeps taps running through a pump trip, a power cut or a repair.</li>
          <li><strong>Pressure.</strong> A tank on a hill pushes water into the district below without any pump.</li>
        </ul>
      </> },
      { title: 'The mass balance', body: <>
        <p>Water cannot appear or vanish. Whatever goes in and does not come out must raise the level:</p>
        <Eq>change in volume = (inflow − outflow) × time</Eq>
        <Example>A reservoir holds 60,000 m³. The pumps fail while 8,000 m³/h flows out. With no inflow it lasts 60,000 ÷ 8,000 = 7.5 hours. If half the inflow is restored (4,000 m³/h), it lasts 60,000 ÷ 4,000 = 15 hours.</Example>
        <TankModel />
      </> },
      { title: 'Too much storage is a problem too', body: <>
        <p>Water that sits for days loses its chlorine, warms up and can grow bacteria. Good operators let tanks fall and refill every day, so the water stays fresh, while keeping enough in reserve for an emergency.</p>
      </> },
    ],
    takeaways: ['Tank level = the running total of inflow minus outflow.', 'Time to empty = volume ÷ (outflow − inflow).', 'Turn the water over daily, but keep an emergency reserve.'],
  },
  {
    id: 'pipes', module: 'hydraulics', level: 'Intermediate', minutes: 15, icon: 'pipe', page: '/pipelines', pageLabel: 'Pipeline Network',
    title: 'Pipes and head loss',
    summary: 'Friction takes energy from moving water. Diameter matters far more than you expect.',
    objectives: ['Explain head and head loss in metres of water', 'Use the Hazen–Williams equation', 'Predict how flow and diameter change friction'],
    live: (s) => [['Trunk main flow', f0(s.pipelines['PL-01'].flow), 'm³/h'], ['Velocity', f2(s.pipelines['PL-01'].velocity), 'm/s'], ['Head loss', f1(s.pipelines['PL-01'].headloss), 'm']],
    look: 'Look through the pipe register and find the main with the highest head loss per kilometre. Look at its diameter, age and material.',
    sections: [
      { title: 'Energy as a height', body: <>
        <p>Water engineers measure energy as a <strong>head</strong>, in metres. A head of 50 m means the water has enough energy to rise 50 m. As water flows, friction against the pipe wall uses some of it up. That is <strong>head loss</strong>, and pumps have to replace it.</p>
      </> },
      { title: 'The Hazen–Williams equation', body: <>
        <Eq>h<sub>f</sub> = 10.67 · L · Q<sup>1.852</sup> / (C<sup>1.852</sup> · D<sup>4.87</sup>)</Eq>
        <p>Here Q is flow in m³/s, L is length and D is diameter in metres, and C describes how smooth the pipe is. Look at the powers:</p>
        <ul>
          <li>Double the <strong>flow</strong> and head loss rises about 3.6 times (2<sup>1.852</sup>).</li>
          <li>Halve the <strong>diameter</strong> and head loss rises about 29 times (2<sup>4.87</sup>).</li>
        </ul>
        <Example title="Worked example: the Ruvu Chini trunk main">
          The simulated trunk main is {trunk.length} km long and {f0(trunk.diameter)} mm wide, with C = {trunk.C}. At {f0(TRUNK_Q)} m³/h the water moves at {f1(velocity(TRUNK_Q, trunk.diameter))} m/s and loses {f0(trunkLoss)} m of head, or {f2(trunkLoss / trunk.length)} m per kilometre. The pumps must supply that {f0(trunkLoss)} m on top of the height of the hill.
        </Example>
        <PipeModel />
      </> },
      { title: 'Choosing a diameter', body: <>
        <p>A bigger pipe costs more to buy and less to run. A smaller pipe is cheap on day one and expensive every day after. Designers usually aim for somewhere around 0.6 to 2 m/s, then compare the total cost over the life of the pipe.</p>
        <Practice>Old iron pipes grow rough inside, so C falls over the years. The same pump then delivers less water for the same electricity.</Practice>
      </> },
    ],
    takeaways: ['Head loss grows with nearly the square of flow.', 'Diameter is the strongest lever: a slightly bigger pipe cuts friction sharply.', 'Rough, old pipes waste pumping energy.'],
  },
  {
    id: 'pumps', module: 'hydraulics', level: 'Intermediate', minutes: 15, icon: 'pump', page: '/stations', pageLabel: 'Pumping Stations',
    title: 'Pumps and operating points',
    summary: 'Why a pump delivers what the pipeline allows, not what the label says.',
    objectives: ['Read a pump curve and a system curve', 'Find the operating point and explain why it moves', 'Explain why running at best efficiency saves money'],
    live: (s) => [['Ruvu Juu flow', f0(s.stations['PS-RJ'].flow), 'm³/h'], ['Head', f0(s.stations['PS-RJ'].head), 'm'], ['Efficiency', f0(s.stations['PS-RJ'].eta * 100), '%']],
    look: 'Choose a station and switch one pump from AUTO to OFF. Watch the operating point move along the curve, then set it back to AUTO.',
    sections: [
      { title: 'Two curves meet', body: <>
        <p>A pump gives a high head at low flow and a low head at high flow. That is the <strong>pump curve</strong>. The pipeline is the opposite: the more flow you want, the more head it needs. That is the <strong>system curve</strong>, made of the height to climb plus friction:</p>
        <Eq>H<sub>needed</sub> = static lift + friction loss(Q)</Eq>
        <p>The pump runs where the two curves cross. This is the <strong>operating point</strong>.</p>
        <PumpModel />
      </> },
      { title: 'Adding pumps gives less than you think', body: <>
        <p>Two pumps side by side can pass twice the flow, but more flow means much more friction. In a long main that is mostly friction, the last pump you start may add only a little water for a lot of electricity.</p>
      </> },
      { title: 'Efficiency and speed', body: <>
        <p>Every pump has a <strong>best efficiency point</strong>. Away from it, more of the electricity turns into heat, noise and vibration. A variable speed drive slows the pump down instead of throttling a valve. The affinity laws say what happens:</p>
        <Eq>flow ∝ speed,  head ∝ speed²,  power ∝ speed³</Eq>
        <Example>Slow a pump to 80 % speed and the power falls to about 0.8³ = 51 %. This holds when the head is mostly friction. When there is a tall hill to climb the saving is smaller, and below a certain speed no water arrives at all.</Example>
      </> },
    ],
    takeaways: ['The operating point is where the pump curve meets the system curve.', 'Extra pumps in parallel give smaller and smaller gains.', 'Run near the best efficiency point, and slow down rather than throttle.'],
  },
  {
    id: 'pressure', module: 'hydraulics', level: 'Intermediate', minutes: 12, icon: 'sensor', page: '/monitoring', pageLabel: 'Pressure & Flow',
    title: 'Pressure at the tap',
    summary: 'How height and friction decide whether water reaches the top floor.',
    objectives: ['Calculate pressure from levels and head loss', 'Explain why pressure falls at busy times', 'Describe a district metered area'],
    live: (s) => [['Lowest district pressure', f1(s.totals.minPressure), 'm'], ['Kinondoni', f1(s.zones['Z-KIN'].pressure), 'm'], ['Kigamboni', f1(s.zones['Z-KGB'].pressure), 'm']],
    look: 'Find the district with the lowest pressure. Is it on high ground, far from its reservoir, or drawing a lot of water?',
    sections: [
      { title: 'Pressure comes from height', body: <>
        <p>Stand a 10 m column of water on its end and it presses down with almost exactly 1 bar. So pressure can be written as metres of water, and calculated from levels alone:</p>
        <Eq>pressure = reservoir level − head loss − ground level</Eq>
        <Example>A reservoir stands at 100 m above sea level. A customer’s house is at 40 m and the feeder loses 15 m to friction. Pressure = 100 − 15 − 40 = 45 m, about 4.4 bar.</Example>
        <PressureModel />
      </> },
      { title: 'Not too low, not too high', body: <>
        <p>The twin uses 10 m as its minimum service level. Below that, upper floors run dry and dirty water can be sucked in through leaks. Very high pressure causes trouble too: pipes burst more often and every leak runs faster.</p>
      </> },
      { title: 'District metered areas', body: <>
        <p>Networks are divided into <strong>district metered areas</strong> (DMAs). Each has a flow meter at the entrance and a pressure logger at its worst point, usually the highest or furthest place. If pressure is fine there, it is fine everywhere in the district.</p>
      </> },
    ],
    takeaways: ['10 m of water is about 1 bar.', 'Pressure falls when flow rises, because friction takes a bigger share.', 'Customers on high ground are the first to lose supply.'],
  },
  {
    id: 'energy', module: 'operations', level: 'Intermediate', minutes: 12, icon: 'energy', page: '/energy', pageLabel: 'Energy & kWh/m³',
    title: 'Energy per cubic metre',
    summary: 'The single number that ties pumping, efficiency and leakage together.',
    objectives: ['Calculate pumping power', 'Explain what kWh/m³ delivered measures', 'Compare three ways to reduce it'],
    live: (s) => [['Right now', f2(s.totals.kwhPerM3), 'kWh/m³'], ['Electrical load', f1(s.totals.totalKw / 1000), 'MW'], ['Tariff band', s.totals.tariff.name, '']],
    look: 'Compare the stations. Which one uses the most energy per m³? Check its total head before you call it inefficient.',
    sections: [
      { title: 'Lifting water takes power', body: <>
        <Eq>P = ρ · g · Q · H / (η<sub>pump</sub> · η<sub>motor</sub>)</Eq>
        <p>ρ is the density of water, g is gravity, Q is flow, H is the head, and η is efficiency.</p>
        <Example>Lifting 1,000 m³/h through 100 m takes {f1(hydraulicPowerKw(1000, 100))} kW of useful power. With an 80 % pump and a 95 % motor the meter shows {f0(electricalPowerKw(1000, 100, 0.8))} kW. Divide by the flow and you get {f2(electricalPowerKw(1000, 100, 0.8) / 1000)} kWh for every cubic metre.</Example>
      </> },
      { title: 'Why we divide by water delivered', body: <>
        <p>The headline figure on the Overview page is total energy divided by water that <strong>reaches customers</strong>, not water pumped. A cubic metre that leaks away has already been treated and pumped, so its energy is wasted and the figure goes up.</p>
        <EnergyModel />
      </> },
      { title: 'When you pump matters too', body: <>
        <p>Electricity often costs more in the evening. If the reservoirs are big enough, pumps can fill them at night on a cheaper rate and rest during the peak. This cuts the bill, though it does not necessarily cut the energy used.</p>
        <Practice>Look at the whole picture. A plan that saves money but leaves tanks nearly empty at 22:00 has traded cost for risk.</Practice>
      </> },
    ],
    takeaways: ['About 0.27 kWh lifts 1 m³ by 100 m in a perfect pump. Real pumps need more.', 'Leakage wastes energy as well as water.', 'Shifting pumping off-peak saves cost, not necessarily energy.'],
  },
  {
    id: 'leakage', module: 'operations', level: 'Intermediate', minutes: 15, icon: 'leak', page: '/leakage', pageLabel: 'Leakage Detection',
    title: 'Leakage and lost water',
    summary: 'Where water disappears, how it is found, and what reduces it.',
    objectives: ['Define non-revenue water and split it into its parts', 'Explain how pressure drives leakage', 'Describe two ways to detect a hidden leak'],
    live: (s) => [['Non-revenue water', f1(s.rolling.nrwPct), '%'], ['Losing now', f0(s.totals.losses), 'm³/h'], ['Open leaks', f0(s.totals.activeLeaks), '']],
    look: 'Use the leak simulator to start a leak in one district, then speed up the clock. How long does the twin take to notice it? Try a smaller one.',
    sections: [
      { title: 'Non-revenue water', body: <>
        <p><strong>Non-revenue water</strong> (NRW) is water that is put into the network but never billed. It has three parts:</p>
        <ul>
          <li><strong>Real losses:</strong> leaks, bursts and overflowing tanks.</li>
          <li><strong>Apparent losses:</strong> faulty meters, billing errors and illegal connections. Someone used this water, but it was not billed.</li>
          <li><strong>Authorised but unbilled use:</strong> fire-fighting and flushing pipes, for example.</li>
        </ul>
        <Eq>NRW % = (water supplied − water billed) / water supplied × 100</Eq>
        <p>This twin models real losses only, so its NRW figure is all leakage.</p>
      </> },
      { title: 'Pressure drives leaks', body: <>
        <p>Leakage follows pressure through a power law, where N1 is about 0.5 for a fixed hole in a metal pipe and can reach 1.5 for cracks that open wider under pressure:</p>
        <Eq>L = L<sub>0</sub> · (P / P<sub>0</sub>)<sup>N1</sup></Eq>
        <Example>With N1 = 1, lowering night pressure from 60 m to 30 m cuts background leakage in half, without digging up a single pipe.</Example>
        <LeakageModel />
      </> },
      { title: 'Finding what you cannot see', body: <>
        <ul>
          <li><strong>Flow balance:</strong> on a trunk main, compare the meters at each end. What went in and did not come out has leaked.</li>
          <li><strong>Minimum night flow:</strong> between about 02:00 and 04:00 almost everyone is asleep. If a district still draws a lot of water, most of it is leakage.</li>
        </ul>
      </> },
    ],
    takeaways: ['NRW = real losses + apparent losses + unbilled authorised use.', 'Lower pressure means less leakage and fewer bursts.', 'Volume lost = leak rate × run time, so finding leaks quickly matters as much as fixing them.'],
  },
  {
    id: 'demand', module: 'operations', level: 'Intermediate', minutes: 12, icon: 'zone', page: '/forecast', pageLabel: 'Demand Forecast',
    title: 'Demand and forecasting',
    summary: 'How much water people use, when they use it, and how to plan for growth.',
    objectives: ['Estimate demand from population and use per person', 'Explain daily peaks and the peak factor', 'Tell short-term forecasting from long-term planning'],
    live: (s) => [['Demand now', f0(s.totals.consumption), 'm³/h'], ['Temperature', f0(s.totals.temperature), '°C'], ['Delivered today', compact(s.today?.delivered ?? 0), 'm³']],
    look: 'Compare the forecast with the shaded range around it. Why does the range get wider the further ahead you look?',
    sections: [
      { title: 'Average demand', body: <>
        <Eq>average demand = population × litres per person per day</Eq>
        <Example>A district of 100,000 people using 120 litres a day each needs 12,000,000 litres, which is 12,000 m³ a day or 500 m³/h on average.</Example>
      </> },
      { title: 'People do not use averages', body: <>
        <p>Demand is low at night, jumps when people get up and rises again in the evening. The <strong>peak factor</strong> is the peak divided by the average. In this twin the morning peak is about {f1(Math.max(...DIURNAL))} times the average, and pipes and tanks must be sized for that hour.</p>
        <DemandModel />
      </> },
      { title: 'Tomorrow and twenty years from now', body: <>
        <p><strong>Short-term forecasts</strong> look hours or days ahead. They use recent demand, the day of the week and the weather, and help operators plan pumping.</p>
        <p><strong>Long-term plans</strong> look decades ahead. They use population growth and use per person, and tell a utility when to build. The twin’s plants can make {f0(capacity)} m³ a day in total, so growth will one day outrun them.</p>
        <Practice>Cutting leakage frees water that has already been treated. It can delay the need for a new treatment works by years.</Practice>
      </> },
    ],
    takeaways: ['Average demand = people × use per person.', 'Design for the peak hour, not the average.', 'At 4.5 % growth a year, demand doubles in about 16 years.'],
  },
  {
    id: 'digital-twins', module: 'operations', level: 'Advanced', minutes: 15, icon: 'sensor', page: '/simulation', pageLabel: 'Simulation Center',
    title: 'Thinking with a digital twin',
    summary: 'Spot faults by comparing expected with measured, and run a fair experiment.',
    objectives: ['Use residuals to tell a fault from noise', 'Balance missed leaks against false alarms', 'Design a what-if experiment with a baseline'],
    live: (s) => [['Kinondoni measured', f0(s.zones['Z-KIN'].meterFlow), 'm³/h'], ['Kinondoni expected', f0(s.zones['Z-KIN'].expected), 'm³/h'], ['Active alarms', f0(s.totals.activeAlarms), '']],
    look: 'Run any scenario and read the comparison table from top to bottom. Did every measure get better or worse together? Usually something is traded away.',
    sections: [
      { title: 'Residuals: measured minus expected', body: <>
        <p>The twin predicts how much water each district should be drawing. The difference between the meter and the prediction is the <strong>residual</strong>. In a healthy network it wobbles around zero. A leak pushes it up and keeps it there.</p>
        <Eq>residual = measured flow − expected flow</Eq>
        <DetectionModel />
        <p>Notice the trade-off. A low alarm limit catches small leaks but cries wolf, and operators soon ignore alarms that are usually wrong. A high limit is quiet but misses real leaks.</p>
      </> },
      { title: 'A fair experiment', body: <>
        <p>To find out what a change does, alter one thing and keep the rest the same. The Simulation Center does this for you. It runs the network twice from the same starting point with the same random numbers, once as normal (the <strong>baseline</strong>) and once with your scenario. Any difference comes from the scenario.</p>
      </> },
      { title: 'Read more than one number', body: <>
        <p>One figure can mislead. When supply fails, pressure collapses and so does leakage, so NRW can look <em>better</em> during a crisis. Energy per m³ can fall as well, simply because reservoirs are being drained without being refilled. Always check who went without water.</p>
        <Practice>Every model is a simplification. This one treats each district as a single point and skips pressure surges and water chemistry in the pipes. Knowing what a model leaves out is part of using it well.</Practice>
      </> },
    ],
    takeaways: ['A residual that stays away from zero means something has changed.', 'Compare against a baseline and change one thing at a time.', 'Never judge a scenario on one number.'],
  },
];

export const lessonById = Object.fromEntries(LESSONS.map((l) => [l.id, l]));
export const lessonForPage = (path) => LESSONS.find((l) => l.page === path) ?? null;
