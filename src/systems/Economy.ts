import { CropType, CROPS } from '../data/crops';

export class Economy {
  private _gold: number;
  private _selectedCrop: CropType | null = null;
  private _sellMultiplier = 1;

  constructor(initialGold = 10) {
    this._gold = initialGold;
  }

  get gold(): number { return this._gold; }
  get selectedCrop(): CropType | null { return this._selectedCrop; }

  canAfford(cropType: CropType): boolean {
    return this._gold >= CROPS[cropType].cost;
  }

  selectCrop(cropType: CropType): void {
    this._selectedCrop = cropType;
  }

  plant(cropType: CropType): boolean {
    if (!this.canAfford(cropType)) return false;
    this._gold -= CROPS[cropType].cost;
    return true;
  }

  sell(cropType: CropType): void {
    this._gold += Math.round(CROPS[cropType].sellPrice * this._sellMultiplier);
  }

  setSellMultiplier(n: number): void {
    this._sellMultiplier = n;
  }

  addGold(n: number): void {
    this._gold += n;
  }

  restore(gold: number, selectedCrop: CropType | null): void {
    this._gold = gold;
    this._selectedCrop = selectedCrop;
  }
}
