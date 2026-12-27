import test from 'node:test';
import assert from 'node:assert/strict';
import {parseFacility} from '../lib/facility-config.js';
const base={club_name:'Test Golf Centre',postcode:'AB1 1AB',address:'Test address',website:'https://example.com',nation:'Scotland',country:'UK',national_union:'',operator_group:'',evidence:'Test evidence',facility_type:'Golf centre',ownership_type:'Municipal',affiliation_status:'Unknown',operating_status:'Active'};
const form=values=>{const f=new FormData();for(const [k,v] of Object.entries({...base,...values}))f.set(k,v);return f;};
test('facility type and ownership do not imply affiliation',()=>{const r=parseFacility(form({affiliation_status:'Affiliated',national_union:'Scottish Golf'}));assert.equal(r.details.ownership_type,'Municipal');assert.equal(r.details.affiliation_status,'Affiliated');assert.equal(r.details.country,'United Kingdom');});
test('unaffiliated and unknown remain distinct and bad websites are rejected',()=>{assert.equal(parseFacility(form({affiliation_status:'Unaffiliated'})).details.affiliation_status,'Unaffiliated');assert.equal(parseFacility(form({affiliation_status:'Unaffiliated',national_union:'Scottish Golf'})),null);assert.equal(parseFacility(form({website:'javascript:alert(1)'})),null);});
test('closed status is valid and does not imply a union',()=>assert.equal(parseFacility(form({operating_status:'Closed'})).details.operating_status,'Closed'));
