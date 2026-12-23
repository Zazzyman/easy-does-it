/* Warning signs. Each line names the pages it came from. Full list and dates are in SOURCES.md. */
export const SRC={
  umass:["UMass Memorial Health: discharge instructions, open rotator cuff repair","https://www.ummhealth.org/health-library/discharge-instructions-for-open-rotator-cuff-repair"],
  ml1:["MedlinePlus (US National Library of Medicine): shoulder surgery, discharge","https://medlineplus.gov/ency/patientinstructions/000179.htm"],
  ml2:["MedlinePlus: using your shoulder after surgery","https://medlineplus.gov/ency/patientinstructions/000175.htm"],
  cdc:["CDC: about blood clots","https://www.cdc.gov/blood-clots/about/index.html"],
  nhs:["NHS: pulmonary embolism","https://www.nhs.uk/conditions/pulmonary-embolism/"],
  aaosClot:["American Academy of Orthopaedic Surgeons: deep vein thrombosis","https://orthoinfo.aaos.org/en/diseases--conditions/deep-vein-thrombosis/"],
  aaosCuff:["American Academy of Orthopaedic Surgeons: rotator cuff surgery","https://orthoinfo.aaos.org/en/treatment/rotator-cuff-tears-surgical-treatment-options/"],
  mgb:["Mass General Brigham: rehabilitation protocol, large to massive tear","https://www.massgeneralbrigham.org/content/dam/unified-xwalk/pdf/patient-education/english/rehabilitation-protocol-for-rotator-cuff-tear-large-to-massive-tear.pdf"],
  columbia:["ColumbiaDoctors: rotator cuff disorders","https://www.columbiadoctors.org/health-library/condition/rotator-cuff-disorders/"],
  cleveland:["Cleveland Clinic: rotator cuff tear","https://my.clevelandclinic.org/health/diseases/8291-rotator-cuff-tear"],
};
export const EMERGENCY=[
  ["Chest pain, or sudden pain in the upper back",["umass","nhs","cdc"]],
  ["Shortness of breath, or sudden trouble breathing",["umass","nhs","cdc"]],
  ["Passing out, or feeling faint",["nhs","cdc"]],
  ["A very fast or uneven heartbeat",["nhs","cdc"]],
  ["Coughing up blood",["cdc"]],
];
export const CALL=[
  ["A fever of 100.4°F (38°C) or higher, or shaking chills. If your surgeon gave you a different number, use theirs.",["umass","ml1"]],
  ["The wound is red, warm, swollen, draining, or smells bad",["umass","ml1"]],
  ["Bleeding that soaks the dressing and doesn't stop when you press on it",["ml1","ml2"]],
  ["Numbness or tingling that is new or won't go away, or a hand or fingers that are cool, darker, or blue-gray",["umass","ml1","mgb"]],
  ["Pain that is getting worse, or that pain medicine doesn't ease",["umass","ml1"]],
  ["Swelling in the arm on the surgery side",["umass","ml1"]],
  ["Swelling, pain, warmth or a color change in a leg or arm. This can be a blood clot.",["cdc","aaosClot"]],
  ["A pop in the shoulder, sudden bad pain, or suddenly not being able to move the arm. These can be signs of a new tear.",["columbia","cleveland"]],
  ["Nausea or vomiting",["umass"]],
];
export const LIMITS=[
  "Camera angles are estimates. They can be off by 10 to 15 degrees or more, so the app warns early, about 15 degrees before the limit.",
  "The camera can't see everything. It can't tell whether you are using the muscle, how much weight is on the arm, or what the tendon is doing.",
  "It only coaches exercises your surgeon or therapist cleared and typed in. It never picks one, and it never makes one harder.",
  "It does not replace your therapist or surgeon. If they say something different, do what they say.",
  "It can't call for help. Keep a phone within reach of your free hand.",
];
