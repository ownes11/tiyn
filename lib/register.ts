import { vendor } from './platform';
import { unpack, type Register } from './firms';

let reg: Promise<Register> | null = null;
/** Реестр компаний весит пару мегабайт, поэтому загружается, только когда в выписке встретилось незнакомое ТОО */
export const loadRegister = () => (reg ??= vendor('firms.txt').then(b => unpack(Uint8Array.from(atob(new TextDecoder().decode(b).trim()), c => c.charCodeAt(0)))).catch(e => { reg = null; throw e; }));
