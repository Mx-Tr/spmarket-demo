var e={"sdek-44":[55.7539,37.6208,11],"sdek-137":[59.9343,30.3351,11],"sdek-521":[55.821,37.321,13],"sdek-424":[55.79,49.12,12]};function t(t,n){if(e[t])return e[t];if(!n.length)throw Error(`No coordinates`);let r=e=>n.map(t=>t[e]).sort((e,t)=>e-t)[Math.floor(n.length/2)];return[r(`lat`),r(`lon`),n.length>30?11:n.length>3?12:14]}var n=`#map :is(.widget__marker-count, .officeCluster) {
  display: grid;
  place-items: center;
  color: white;
  border-radius: 50%;
  background: #202628;
  min-width: 36px;
  height: 36px;
  padding: 0 6px;
  font:
    600 14px system-ui,
    sans-serif;
  border: 2px solid white;
  box-shadow: 0 1px 5px #0003;
}
#map :is(.widget__marker-extradition, .officePin) {
  width: 36px;
  height: 36px;
  display: grid;
  place-items: center;
}
#map :is(.widget__marker-extradition, .officePin)::before {
  content: '';
  width: 20px;
  height: 20px;
  border: 2px solid white;
  border-radius: 50%;
  background: radial-gradient(circle, white 4px, #202628 4.5px);
  box-shadow: 0 1px 5px #0003;
}
#map :is(.widget__marker-extradition, .officePin).isSelected::before,
#map :is(.widget__marker-extradition, .officePin):hover::before {
  width: 30px;
  height: 30px;
  background: radial-gradient(circle, white 4px, #ff780a 4.5px);
}
`;export{t as n,n as t};