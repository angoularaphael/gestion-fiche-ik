import fs from 'fs';
import path from 'path';

let cache = null;

export function loadDestinations() {
  if (cache) return cache;
  const file = path.join(process.cwd(), 'data', 'destinations.json');
  cache = JSON.parse(fs.readFileSync(file, 'utf8'));
  return cache;
}

export function getProfile() {
  return loadDestinations().profile;
}

export function getDestinationList() {
  return loadDestinations().destinations;
}
