// How sharp the picture can be for the frame rate this computer keeps.
export const lowest=1.4
const full=2,step=.84,look=1.5
export function budget(){
  let at=full,sum=0,n=0,pace=1/60,good=0,late=0,wait=20,tried:{mean:number}|undefined
  return {
    get at(){return at},
    skip(){sum=n=0},
    frame(dt:number){
      sum+=dt;n++
      if(sum<look)return
      const mean=sum/n
      sum=n=0
      // Faster than we thought it could go, so judge it afresh.
      if(mean<pace*.9)pace=1/60
      if(mean>pace*1.2){
        good=0
        // Once can be a new view loading.
        if(++late<2)return
        if(!tried)wait=Math.min(240,wait*2)
        tried??={mean}
        if(at>lowest)at=Math.max(lowest,at*step)
        // Drawing less didn't help. Something else holds it back, such as a low battery, so keep the full picture.
        else if(mean>tried.mean*.92){pace=mean;at=full;tried=undefined}
        return
      }
      tried=undefined;late=0
      good+=look
      if(at<full&&good>wait){at=Math.min(full,at/step);good=0}
    },
  }
}
