import {pbkdf2Sync, randomBytes} from 'node:crypto';
import {writeFileSync} from 'node:fs';
const passcode=process.env.TIM_MOVIES_PASSCODE;
if (!passcode) throw Error('Set TIM_MOVIES_PASSCODE first.');
const salt=randomBytes(16);
const digest=pbkdf2Sync(passcode,salt,600000,32,'sha256');
writeFileSync('src/static-access-config.json',JSON.stringify({salt:salt.toString('hex'),digest:digest.toString('hex'),length:passcode.length,numeric:/^\d+$/.test(passcode)},null,2)+'\n');
