export interface VolumeFit {
  symbol:string;
  seconds:number;
  splits: {name:'train'|'validation'|'test'; start:string;end:string;size:number;alerts:number;baseline:number}[];
  latest:{day:string;score:number;flag:boolean};
}
export interface VolumeReview {
  activeId:string|null;
  runs:{id:string;createdAt:string;version:string;dataset:string;fits:VolumeFit[]}[];
}
