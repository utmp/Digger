/* 

                                                                     
88888888ba,    88                                                    
88      `"8b   ""                                                    
88        `8b                                                        
88         88  88   ,adPPYb,d8   ,adPPYb,d8   ,adPPYba,  8b,dPPYba,  
88         88  88  a8"    `Y88  a8"    `Y88  a8P_____88  88P'   "Y8  
88         8P  88  8b       88  8b       88  8PP"""""""  88          
88      .a8P   88  "8a,   ,d88  "8a,   ,d88  "8b,   ,aa  88          
88888888Y"'    88   `"YbbdP"Y8   `"YbbdP"Y8   `"Ybbd8"'  88          
                    aa,    ,88   aa,    ,88                          
                     "Y8bbdP"     "Y8bbdP"                           

    Digger: a tiny in-memory graph database  

*/



let Digger = {}     // namespace
Digger.G = {}       // prototype

Digger.graph = function(V,E){
    let graph = Object.create(Digger.G);
    graph.edges = []
    graph.vertices = []
    graph.vertexIndex = {}
    graph.autoId = 1    // auto-incrementing id

    // add vertices and edges if their type is array
    if(Array.isArray(V),graph.addVertices(V))
    if(Array.isArray(E), graph.addEdges(E))
    return graph
}

Digger.G.v = function(){
    let query = Digger.query(this)
    query.add('vertex',[].slice.call(arguments))
    return query
}

Digger.G.addVertex = function(vertex){
    // check autoId doesn't overwrite
    if(vertex._id >= this.autoId)
        this.autoId = vertex._id + 1
    if(!vertex._id)
        vertex._id = this.autoId++
    else if(this.findVertexById(vertex._id))
        return Digger.error('A vertex with id ' + vertex._id + 'already exists')

    this.vertices.push(vertex)
    this.vertexIndex[vertex._id] = vertex
    vertex._out = [];  vertex._in = []
    return vertex._id
}

Digger.G.addEdge = function(edge){
    edge._in = this.findVertexById(edge._in)
    edge._out = this.findVertexById(edge._out)

    if(!(edge._in && edge._out))
        return Digger.error("That edge's " + (edge._in ? 'out': 'in') + "vertext wasn't found")
    edge._out._out.push(edge)
    edge._in._in.push(edge)
    this.edges.push(edge)
}

Digger.G.addVertices = function(vertices) { vertices.forEach(this.addVertex.bind(this))}
Digger.G.addEdges = function(edges){ edges.forEach(this.addEdge.bind(this))}

Digger.G.removeVertex = function(vertex){
    vertex._in.slice().forEach(Digger.G.removeEdge.bind(this))
    vertex._out.slice().forEach(Digger.G.revoveEdge.bind(this))
    Digger.remove(this.vertices,vertex)
    delete this.vertexIndex[vertex._id]
}

Digger.G.removeEdge = function(edge){
    Digger.remove(edge._in._in,edge)
    Digger.remove(edge._out._out,edge)
    Digger.remove(this.edge,edge)
}

Digger.G.findVertices = function(args){
    if(typeof args[0] == 'object')
        return this.searchVertices(args[0])
    else if(args.length == 0)
        return this.vertices.slice()
    else
        return this.findVerticesByIds(args)
}

Digger.G.findVerticesByIds = function(ids){
    if(ids.length == 1){
        let maybe_vertex = this.findVertexById(ids[0])
        return maybe_vertex ? [maybe_vertex] : []
    }
    return ids.map(this.findVertexById.bind(this)).filter(Boolean)
}

Digger.G.findVertexById = function(vertex_id){
    return this.vertexIndex[vertex_id]
}

Digger.G.searchVertices = function(filter){
    return this.vertices.filter(function(vertex){
        return Digger.objectFilter(vertex,filter)
    })
}

Digger.G.findOutEdges = function(vertex){ return vertex._out;}
Digger.G.findInEdges = function(vertex){ return vertex._in;}

// serialization
Digger.G.toString = function() { return Digger.jsonify(this)}

Digger.G.fromString = function(str) { 
    let obj = Digger.parseJSON(str)
    if(!obj) return null
    return Digger.graph(obj.V, obj.E)
}
