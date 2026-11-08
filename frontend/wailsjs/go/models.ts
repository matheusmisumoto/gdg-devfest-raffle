export namespace main {
	
	export class Participant {
	    id: string;
	    name: string;
	    detail?: string;
	    status: string;
	    updatedAt: string;
	
	    static createFrom(source: any = {}) {
	        return new Participant(source);
	    }
	
	    constructor(source: any = {}) {
	        if ('string' === typeof source) source = JSON.parse(source);
	        this.id = source["id"];
	        this.name = source["name"];
	        this.detail = source["detail"];
	        this.status = source["status"];
	        this.updatedAt = source["updatedAt"];
	    }
	}

}

