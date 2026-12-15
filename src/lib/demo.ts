export const DEMO_PASSWORD = "portrait-demo";

export const DEMO_CLIENT = {
  id: "usr_demo_alex",
  name: "Alex Rivera",
  email: "alex@lenslink.demo",
  phone: "+55 11 98888-0198",
};

export const DEMO_MAYA = {
  id: "usr_demo_maya",
  name: "Maya Chen",
  email: "maya@lenslink.demo",
  phone: "+55 11 98888-0148",
  city: "São Paulo",
  hourlyRateCents: 15000,
  sessionLengths: [60, 120],
  bio: "On-location portraits and family sessions around São Paulo. I like open shade, porches, and a calm pace when kids are in the frame.",
};

export const DEMO_LEO = {
  id: "usr_demo_leo",
  name: "Leo Martins",
  email: "leo@lenslink.demo",
  phone: "+55 21 98888-0174",
  city: "Rio de Janeiro",
  hourlyRateCents: 20000,
  sessionLengths: [60, 90, 180],
  bio: "Small-business and event coverage in Rio: storefronts, dinners, and launch nights. I keep the schedule tight and the pictures unforced.",
};

export const DEMO_ACCOUNTS = [
  { role: "Client", name: DEMO_CLIENT.name, email: DEMO_CLIENT.email },
  { role: "Photographer", name: DEMO_MAYA.name, email: DEMO_MAYA.email },
  { role: "Photographer", name: DEMO_LEO.name, email: DEMO_LEO.email },
] as const;
