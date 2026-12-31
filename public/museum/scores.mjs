// Main-line move coordinates from the public March 2016 SGF scores.
// Each position is reconstructed from move one, including liberties and captures.
export const scores=[
 'pddpcdqpopoqnqpqcnfqmpqnicdjpoqocpcqbqcobpbodobndqepdrcmjpcgedqfqepfndpioj',
 'pddpcdqpopoqnqpqcnfqmppoiqechdcgedcjdcbpncqiepeodkfpckdjejeifiehfhbjfkfgggffgfmcmdlcnbidhcjgpjpiojoininhmhngmgminjmflinendmjlfmkmenflhqjkkikjighhjgehefdfcki'
]
export const move=(score,i)=>score.charCodeAt(i*2)-97+(score.charCodeAt(i*2+1)-97)*19
function around(p){
 return [p-19,p+19,p%19?p-1:-1,p%19<18?p+1:-1].filter(n=>n>=0&&n<361)
}
export function position(score,count){
 const cells=new Uint8Array(361)
 for(let i=0;i<count;i++){
   const p=move(score,i),color=1+i%2
   if(cells[p])throw Error('Occupied point at '+(i+1))
   cells[p]=color
   for(const q of around(p))if(cells[q]&&cells[q]!==color){
     const group=new Set([q])
     let liberty=false
     for(const stone of group)for(const n of around(stone)){
       if(!cells[n])liberty=true
       else if(cells[n]===cells[q])group.add(n)
     }
     if(!liberty)for(const n of group)cells[n]=0
   }
 }
 return cells
}
